import base64
import hashlib
import hmac
import re
import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode, urlsplit, urlunsplit

from jose import JWTError, jwt
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants import team_roles
from app.core.config import settings
from app.core.request_service import SERVICE_SURVEYS
from app.models.mcp import McpGrant
from app.models.organization import Organization, OrganizationMember
from app.models.user import User
from app.repositories import user_repository

SCOPE = "svod:mcp"
SCOPES = (SCOPE, "offline_access")
AUTH_METHODS = ("none", "client_secret_basic", "client_secret_post")
GRANT_TYPES = ("authorization_code", "refresh_token")
ACCESS_TTL = 3600
CONSENT_TTL = timedelta(minutes=15)
GRANT_TTL = timedelta(days=30)
PKCE_CHALLENGE = re.compile(r"[A-Za-z0-9_-]{43}")
PKCE_VERIFIER = re.compile(r"[A-Za-z0-9_~.-]{43,128}")
CALLBACKS = {
    "https://claude.ai/api/mcp/auth_callback",
    "https://chatgpt.com/connector_platform_oauth_redirect",
    "https://www.cursor.com/agents/mcp/oauth/callback",
    "https://cursor.com/agents/mcp/oauth/callback",
    "cursor://anysphere.cursor-mcp/oauth/callback",
}


class OAuthError(Exception):
    def __init__(self, error: str, description: str, status: int = 400) -> None:
        self.error = error
        self.description = description
        self.status = status


def resource_url() -> str:
    return settings.MCP_PUBLIC_URL.rstrip("/")


def issuer_url() -> str:
    url = urlsplit(resource_url())
    return f"{url.scheme}://{url.netloc}"


def app_url() -> str:
    return (settings.SURVEYS_APP_PUBLIC_URL or settings.APP_PUBLIC_URL).rstrip("/")


def digest(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def _signing_key(purpose: str) -> str:
    return hmac.new(settings.SECRET_KEY.encode(), f"svod:mcp:{purpose}".encode(), "sha256").hexdigest()


def sign(purpose: str, payload: dict) -> str:
    return jwt.encode({**payload, "iss": issuer_url()}, _signing_key(purpose), algorithm="HS256")


def read_signed(purpose: str, encoded: str) -> dict:
    return jwt.decode(encoded, _signing_key(purpose), algorithms=["HS256"], issuer=issuer_url())


def callback_allowed(uri: str) -> bool:
    try:
        url = urlsplit(uri)
        if (
            not uri.isascii() or any(char.isspace() for char in uri) or "\\" in uri or "#" in uri
            or not url.netloc or url.username is not None or url.password is not None
        ):
            return False
        if uri in CALLBACKS or (url.scheme == "https" and uri in settings.MCP_REDIRECT_URIS):
            return True
        if re.fullmatch(r"https://chatgpt\.com/connector/oauth/[a-zA-Z0-9_-]+", uri):
            return True
        return bool(
            url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1", "::1")
            and url.port and url.path == "/callback" and not url.query
        )
    except ValueError:
        return False


def register_client(name: str, redirects: list[str], method: str) -> dict:
    if not all(callback_allowed(uri) for uri in redirects):
        raise OAuthError("invalid_redirect_uri", "Use a registered callback URI for this MCP client.")
    secret = secrets.token_urlsafe(32) if method != "none" else None
    metadata = {
        "client_name": name,
        "redirect_uris": redirects,
        "token_endpoint_auth_method": method,
        "grant_types": list(GRANT_TYPES),
        "response_types": ["code"],
    }
    client_id = sign("client", {
        "jti": uuid.uuid4().hex,
        "name": name,
        "uris": redirects,
        "method": method,
        "secret_digest": digest(secret) if secret else None,
    })
    result = {**metadata, "client_id": client_id}
    if secret:
        result.update(client_secret=secret, client_secret_expires_at=0)
    return result


def load_client(client_id: str) -> dict:
    try:
        return read_signed("client", client_id)
    except JWTError as exc:
        raise OAuthError("invalid_client", "Register this MCP client again.", 401) from exc


def check_resource(resource: str | None) -> None:
    if resource is not None and resource != resource_url():
        raise OAuthError("invalid_target", "The requested resource must match the SVOD MCP URL.")


def requested_scope(value: str | None) -> str:
    scopes = {SCOPE} if value is None else set(value.split())
    if SCOPE not in scopes or not scopes.issubset(SCOPES):
        raise OAuthError("invalid_scope", "Use the scopes published by the SVOD authorization server.")
    return " ".join(scope for scope in SCOPES if scope in scopes)


def callback(uri: str, state: str | None, **values: str) -> str:
    url = urlsplit(uri)
    if state is not None:
        values["state"] = state
    values["iss"] = issuer_url()
    query = "&".join(filter(None, (url.query, urlencode(values))))
    return urlunsplit(url._replace(query=query))


def consent_ticket(client_id: str, client: dict, params: dict[str, str]) -> str:
    redirect_uri = params.get("redirect_uri", "")
    if redirect_uri not in client["uris"] or not callback_allowed(redirect_uri):
        raise OAuthError("invalid_request", "The redirect URI does not match the client registration.")
    state = params.get("state")
    try:
        if params.get("response_type") != "code":
            raise OAuthError("unsupported_response_type", "Only the authorization code flow is supported.")
        challenge = params.get("code_challenge", "")
        if params.get("code_challenge_method") != "S256" or not PKCE_CHALLENGE.fullmatch(challenge):
            raise OAuthError("invalid_request", "An S256 PKCE challenge is required.")
        scope = requested_scope(params.get("scope"))
        check_resource(params.get("resource"))
    except OAuthError as exc:
        return callback(redirect_uri, state, error=exc.error, error_description=exc.description)
    ticket = sign("consent", {
        "exp": datetime.now(timezone.utc) + CONSENT_TTL,
        "jti": uuid.uuid4().hex,
        "client_digest": digest(client_id),
        "client_name": client["name"],
        "resource": resource_url(),
        "redirect_uri": redirect_uri,
        "state": state,
        "challenge": challenge,
        "scope": scope,
    })
    return f"{app_url()}/mcp/connect?{urlencode({'request': ticket})}"


@dataclass(frozen=True)
class TeamAccess:
    id: uuid.UUID
    name: str
    role: str
    can_write: bool


async def available_teams(
    session: AsyncSession, user_id: uuid.UUID, *, organization_id: uuid.UUID | None = None,
    allow_write: bool = True,
) -> list[TeamAccess]:
    query = (
        select(Organization.id, Organization.name, OrganizationMember.role_tag)
        .join(OrganizationMember, OrganizationMember.organization_id == Organization.id)
        .where(OrganizationMember.user_id == user_id, Organization.service == SERVICE_SURVEYS)
        .order_by(Organization.name, Organization.id)
    )
    if organization_id is not None:
        query = query.where(Organization.id == organization_id)
    return [
        TeamAccess(team_id, name, team_roles.normalize_role(role), allow_write and team_roles.can_edit(role))
        for team_id, name, role in (await session.execute(query)).all()
    ]


async def finish_consent(
    session: AsyncSession, user: User, ticket: dict, organization_id: uuid.UUID | None, allow_write: bool,
    *, all_teams: bool = False,
) -> str:
    code = None
    if all_teams and organization_id is not None:
        raise OAuthError("invalid_request", "Выберите все команды или одну команду.")
    if all_teams or organization_id is not None:
        teams = await available_teams(session, user.id, organization_id=organization_id)
        if not teams or (allow_write and not any(team.can_write for team in teams)):
            raise OAuthError("access_denied", "У вашей учётной записи нет выбранного доступа к команде.", 403)
        code = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    # Keep the ticket id until its lifetime ends, including on denial or after consuming the code.
    inserted = await session.scalar(
        insert(McpGrant)
        .values(
            id=uuid.UUID(ticket["jti"]),
            user_id=user.id,
            organization_id=organization_id,
            all_teams=all_teams,
            client_digest=ticket["client_digest"],
            client_name=ticket["client_name"],
            resource=ticket["resource"],
            allow_write=allow_write,
            scope=ticket["scope"],
            redirect_uri=ticket["redirect_uri"] if code else None,
            challenge=ticket["challenge"] if code else None,
            code_digest=digest(code) if code else None,
            expires_at=now + CONSENT_TTL,
            created_at=now,
        )
        .on_conflict_do_nothing(index_elements=[McpGrant.id])
        .returning(McpGrant.id)
    )
    if inserted is None:
        raise OAuthError("invalid_request", "Этот запрос на подключение уже обработан.", 409)
    await session.commit()
    values = {"code": code} if code else {"error": "access_denied"}
    return callback(ticket["redirect_uri"], ticket["state"], **values)


async def exchange(
    session: AsyncSession, client_id: str, params: dict[str, str]
) -> dict:
    grant_type = params.get("grant_type")
    if grant_type not in GRANT_TYPES:
        raise OAuthError("unsupported_grant_type", "Use authorization_code or refresh_token.")
    check_resource(params.get("resource"))
    by_code = grant_type == "authorization_code"
    column = McpGrant.code_digest if by_code else McpGrant.refresh_digest
    credential = params.get("code" if by_code else "refresh_token", "")
    grant = await session.scalar(
        select(McpGrant).where(
            column == digest(credential),
            McpGrant.client_digest == digest(client_id),
            McpGrant.resource == resource_url(),
        ).with_for_update()
    )
    now = datetime.now(timezone.utc)
    invalid_grant = OAuthError("invalid_grant", "This authorization is invalid or expired.")
    if grant is None or grant.expires_at <= now or (not grant.all_teams and grant.organization_id is None):
        raise invalid_grant
    if by_code:
        verifier = params.get("code_verifier", "")
        if (
            now - grant.created_at > timedelta(minutes=3)
            or not PKCE_VERIFIER.fullmatch(verifier)
            or params.get("redirect_uri") != grant.redirect_uri
        ):
            raise invalid_grant
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
        if not hmac.compare_digest(challenge, grant.challenge or ""):
            raise invalid_grant
    if "scope" in params and requested_scope(params["scope"]) != grant.scope:
        raise OAuthError("invalid_scope", "Reconnect to change access.")
    user = await user_repository.get_by_id(session, grant.user_id)
    if user is None or not user.is_active:
        raise invalid_grant
    if not grant.all_teams and not await available_teams(session, user.id, organization_id=grant.organization_id):
        raise invalid_grant
    access = secrets.token_urlsafe(32)
    refresh = secrets.token_urlsafe(32)
    grant.access_digest = digest(access)
    grant.refresh_digest = digest(refresh)
    grant.access_expires_at = now + timedelta(seconds=ACCESS_TTL)
    if by_code:
        grant.code_digest = grant.challenge = grant.redirect_uri = None
        grant.expires_at = now + GRANT_TTL
    await session.commit()
    return {
        "access_token": access, "token_type": "Bearer", "expires_in": ACCESS_TTL,
        "refresh_token": refresh, "scope": grant.scope,
    }


async def prune_expired(session: AsyncSession) -> None:
    await session.execute(delete(McpGrant).where(McpGrant.expires_at <= datetime.now(timezone.utc)))
    await session.commit()
