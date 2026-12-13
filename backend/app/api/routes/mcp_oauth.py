import base64
import binascii
import hmac
import uuid
from datetime import datetime, timezone
from typing import Annotated, Literal
from urllib.parse import parse_qsl, unquote_plus, urlsplit

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import JSONResponse, RedirectResponse
from jose import JWTError
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import and_, select
from sqlalchemy.exc import IntegrityError

from app.api.deps import CurrentUser, DbSession
from app.constants import team_roles
from app.core.request_service import SERVICE_SURVEYS
from app.models.mcp import McpGrant
from app.models.organization import Organization, OrganizationMember
from app.repositories import organization_repository
from app.services import mcp_oauth_service as oauth

router = APIRouter()
NO_STORE = {"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"}


def require_enabled() -> None:
    if not oauth.resource_url():
        raise HTTPException(404, "MCP is disabled.")


def metadata_path() -> str:
    return "/.well-known/oauth-protected-resource" + urlsplit(oauth.resource_url()).path


async def limited_body(request: Request, limit: int) -> bytes:
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > limit:
            raise HTTPException(413, "Request body is too large.")
        data.extend(chunk)
    return bytes(data)


def oauth_error(exc: oauth.OAuthError) -> JSONResponse:
    headers = NO_STORE.copy()
    if exc.status == 401:
        headers["WWW-Authenticate"] = 'Basic realm="SVOD MCP OAuth"'
    return JSONResponse(
        {"error": exc.error, "error_description": exc.description}, status_code=exc.status, headers=headers
    )


@router.get("/.well-known/oauth-protected-resource")
@router.get("/.well-known/oauth-protected-resource/mcp")
@router.get("/.well-known/oauth-protected-resource/api/mcp")
async def protected_resource() -> dict:
    require_enabled()
    return {
        "resource": oauth.resource_url(),
        "resource_name": "СВОД Тесты",
        "authorization_servers": [oauth.issuer_url()],
        "bearer_methods_supported": ["header"],
        "scopes_supported": [oauth.SCOPE],
    }


@router.get("/.well-known/oauth-authorization-server")
async def authorization_server() -> dict:
    require_enabled()
    base = f"{oauth.resource_url()}/oauth"
    return {
        "issuer": oauth.issuer_url(),
        "authorization_endpoint": f"{base}/authorize",
        "token_endpoint": f"{base}/token",
        "registration_endpoint": f"{base}/register",
        "response_types_supported": ["code"],
        "response_modes_supported": ["query"],
        "grant_types_supported": oauth.GRANT_TYPES,
        "code_challenge_methods_supported": ["S256"],
        "token_endpoint_auth_methods_supported": oauth.AUTH_METHODS,
        "scopes_supported": oauth.SCOPES,
        "authorization_response_iss_parameter_supported": True,
    }


class RegisterClient(BaseModel):
    model_config = {"str_strip_whitespace": True}

    client_name: str = Field(default="MCP-клиент", min_length=1, max_length=100)
    redirect_uris: list[Annotated[str, Field(min_length=1, max_length=500)]] = Field(min_length=1, max_length=5)
    token_endpoint_auth_method: Literal["none", "client_secret_basic", "client_secret_post"] = "client_secret_basic"
    grant_types: list[Literal["authorization_code", "refresh_token"]] = Field(
        default_factory=lambda: list(oauth.GRANT_TYPES), max_length=2
    )
    response_types: list[Literal["code"]] = Field(default_factory=lambda: ["code"], min_length=1, max_length=1)


@router.post("/mcp/oauth/register")
async def register(request: Request) -> JSONResponse:
    require_enabled()
    try:
        payload = RegisterClient.model_validate_json(await limited_body(request, 16384))
    except ValidationError:
        return oauth_error(oauth.OAuthError("invalid_client_metadata", "Invalid OAuth client metadata."))
    if "authorization_code" not in payload.grant_types or "\x00" in payload.client_name:
        return oauth_error(oauth.OAuthError("invalid_client_metadata", "The authorization_code grant is required."))
    try:
        result = oauth.register_client(payload.client_name, payload.redirect_uris, payload.token_endpoint_auth_method)
    except oauth.OAuthError as exc:
        return oauth_error(exc)
    return JSONResponse(result, status_code=201, headers=NO_STORE)


def unique_params(pairs: list[tuple[str, str]]) -> dict[str, str]:
    result = {}
    for key, value in pairs:
        if key in result:
            raise oauth.OAuthError("invalid_request", "OAuth parameters must be unique.")
        result[key] = value
    return result


@router.get("/mcp/oauth/authorize")
async def authorize(request: Request) -> Response:
    require_enabled()
    try:
        params = unique_params(request.query_params.multi_items())
        if len(request.url.query) > 16000 or len(params.get("state", "")) > 1024:
            raise oauth.OAuthError("invalid_request", "Authorization request is too large.")
        client_id = params.get("client_id", "")
        client = oauth.load_client(client_id)
        redirect = oauth.consent_ticket(client_id, client, params)
    except oauth.OAuthError as exc:
        return oauth_error(exc)
    return RedirectResponse(redirect, status_code=303, headers=NO_STORE)


def authenticate_client(params: dict[str, str], authorization: str) -> str:
    invalid = oauth.OAuthError("invalid_client", "OAuth client authentication failed.", 401)
    client_id = params.get("client_id", "")
    secret = params.get("client_secret", "")
    method = "client_secret_post" if "client_secret" in params else "none"
    if authorization:
        scheme, _, encoded = authorization.partition(" ")
        if scheme.lower() != "basic" or "client_secret" in params:
            raise invalid
        try:
            raw_id, raw_secret = base64.b64decode(encoded, validate=True).decode("ascii").split(":", 1)
            basic_id, secret = unquote_plus(raw_id), unquote_plus(raw_secret)
        except (ValueError, binascii.Error):
            raise invalid from None
        if client_id and client_id != basic_id:
            raise invalid
        client_id, method = basic_id, "client_secret_basic"
    client = oauth.load_client(client_id)
    if client["method"] != method or (
        method != "none" and not hmac.compare_digest(oauth.digest(secret), client["secret_digest"])
    ):
        raise invalid
    return client_id


@router.post("/mcp/oauth/token")
async def token(request: Request, session: DbSession) -> JSONResponse:
    require_enabled()
    try:
        if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "application/x-www-form-urlencoded":
            raise oauth.OAuthError("invalid_request", "Send form-encoded OAuth parameters.")
        try:
            pairs = parse_qsl((await limited_body(request, 16384)).decode(), keep_blank_values=True, max_num_fields=20)
        except ValueError as exc:
            raise oauth.OAuthError("invalid_request", "Invalid token request.") from exc
        params = unique_params(pairs)
        client_id = authenticate_client(params, request.headers.get("authorization", ""))
        result = await oauth.exchange(session, client_id, params)
    except oauth.OAuthError as exc:
        return oauth_error(exc)
    return JSONResponse(result, headers=NO_STORE)


def load_ticket(ticket: str) -> dict:
    require_enabled()
    try:
        payload = oauth.read_signed("consent", ticket)
        if payload["resource"] == oauth.resource_url() and oauth.callback_allowed(payload["redirect_uri"]):
            return payload
    except JWTError:
        pass
    raise HTTPException(400, "Запрос на подключение устарел. Откройте подключение заново в клиенте.")


class ConsentRequest(BaseModel):
    request: str = Field(max_length=8192)


@router.post("/mcp/consent/preview")
async def preview_consent(payload: ConsentRequest, session: DbSession, user: CurrentUser) -> dict:
    ticket = load_ticket(payload.request)
    orgs = await organization_repository.get_orgs_for_user(session, user.id, service=SERVICE_SURVEYS)
    roles = await organization_repository.get_role_tags_for_user(session, user.id)
    return {
        "client_name": ticket["client_name"],
        "callback_host": urlsplit(ticket["redirect_uri"]).netloc,
        "teams": [{"id": org.id, "name": org.name, "can_write": team_roles.can_edit(roles.get(org.id))} for org in orgs],
    }


class ConsentDecision(ConsentRequest):
    organization_id: uuid.UUID | None = None
    allow_write: bool = False


@router.post("/mcp/consent")
async def consent(payload: ConsentDecision, session: DbSession, user: CurrentUser) -> dict:
    ticket = load_ticket(payload.request)
    if payload.organization_id is not None:
        org = await organization_repository.get_org_by_id(session, payload.organization_id)
        if org is None or org.service != SERVICE_SURVEYS:
            raise HTTPException(404, "Команда не найдена.")
    try:
        redirect = await oauth.finish_consent(session, user, ticket, payload.organization_id, payload.allow_write)
    except oauth.OAuthError as exc:
        raise HTTPException(exc.status, exc.description) from exc
    except IntegrityError as exc:
        # A team or membership can be deleted after the consent check.
        await session.rollback()
        raise HTTPException(409, "Не удалось подключить выбранную команду. Откройте подключение заново.") from exc
    return {"redirect_uri": redirect}


@router.get("/mcp/connections")
async def connections(session: DbSession, user: CurrentUser) -> dict:
    grants = (await session.execute(
        select(McpGrant, Organization.name, OrganizationMember.role_tag)
        .join(Organization, Organization.id == McpGrant.organization_id)
        .join(OrganizationMember, and_(
            OrganizationMember.organization_id == McpGrant.organization_id,
            OrganizationMember.user_id == McpGrant.user_id,
        ))
        .where(
            McpGrant.user_id == user.id,
            McpGrant.resource == oauth.resource_url(),
            McpGrant.refresh_digest.is_not(None),
            McpGrant.expires_at > datetime.now(timezone.utc),
        )
        .order_by(McpGrant.created_at.desc())
    )).all() if oauth.resource_url() else []
    return {
        "url": oauth.resource_url() or None,
        "connections": [
            {"id": grant.id, "client_name": grant.client_name, "team_name": name,
             "allow_write": grant.allow_write and team_roles.can_edit(role), "created_at": grant.created_at}
            for grant, name, role in grants
        ],
    }


@router.delete("/mcp/connections/{grant_id}", status_code=204)
async def revoke(grant_id: uuid.UUID, session: DbSession, user: CurrentUser) -> Response:
    grant = await session.scalar(
        select(McpGrant).where(McpGrant.id == grant_id, McpGrant.user_id == user.id).with_for_update()
    )
    if grant is not None:
        grant.code_digest = grant.access_digest = grant.refresh_digest = None
        grant.challenge = grant.redirect_uri = None
        grant.expires_at = grant.created_at + oauth.CONSENT_TTL
        await session.commit()
    return Response(status_code=204)
