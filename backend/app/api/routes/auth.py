from typing import Annotated, Literal
from urllib.parse import urlencode

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Request, Response, UploadFile
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.security import OAuth2PasswordRequestForm

from app.api.deps import CurrentUser, DbSession
from app.core.config import settings
from app.schemas.auth import (
    AccountActivationInfo,
    ActivateAccountRequest,
    ChangePasswordRequest,
    DeleteAccountRequest,
    EmailVerificationRequest,
    LoginRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    RegisterRequest,
    TokenResponse,
    UpdateProfileRequest,
    AvatarColorRequest,
)
from app.schemas.onboarding import OnboardingSurveyRequest, TourUpdateRequest
from app.schemas.user import OnboardingState, UserProfileResponse
from app.services import (
    account_deletion_service,
    auth_service,
    avatar_service,
    oauth_client,
    oauth_service,
    onboarding_service,
)

router = APIRouter()


@router.get("/analytics-status")
async def analytics_status(user: CurrentUser, request: Request, response: Response) -> dict[str, bool]:
    from app.services.author_funnel import browser
    response.headers["Cache-Control"] = "private, no-store"
    state = browser.get()
    return {"excluded": bool(request.cookies.get("svod_internal") == "1"
                             or (user.is_internal and not (state and state.paused)))}


@router.post("/analytics-exclusion")
async def analytics_exclusion(enabled: bool, user: CurrentUser, request: Request, response: Response):
    from app.services.author_funnel import browser, digest
    state = browser.get()
    if not user.is_internal or not state:
        raise HTTPException(status_code=403)
    state.renew = state.reset = enabled
    if not enabled:
        host = request.url.hostname or ""
        public = host == "svodservice.ru" or host.endswith(".svodservice.ru")
        response.delete_cookie("svod_internal", domain="svodservice.ru" if public else None)
        response.set_cookie("svod_pause", digest(state.token), secure=public, httponly=True,
                            max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60, samesite="strict")
    return {"excluded": enabled}



# ---------------------------------------------------------------------------
# Sign-in through Yandex ID (the browser is redirected, so these are GET and answer 302)
# ---------------------------------------------------------------------------


def _oauth_redirect(
    service: str, *, token: str | None = None, error: str | None = None, new_user: bool = False
) -> RedirectResponse:
    base = oauth_service.app_base_url(service)
    if token:
        # In the fragment: it reaches neither a server nor a log. ``new_user`` tells the web app that this
        # sign-in created the account (a registration, which the analytics counts once)
        fragment = {"access_token": token, **({"new_user": "1"} if new_user else {})}
        url = f"{base}/auth/oauth#{urlencode(fragment)}"
    else:
        url = f"{base}/auth?{urlencode({'oauth_error': error or oauth_service.ERROR_FAILED})}"
    response = RedirectResponse(url, status_code=302)
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.delete_cookie(oauth_service.STATE_COOKIE, path="/")
    return response


def _known_provider(provider: str) -> str:
    if provider not in oauth_client.PROVIDERS:
        raise HTTPException(status_code=404, detail="Unknown provider")
    return provider


@router.get("/oauth/providers")
async def oauth_providers() -> dict[str, list[str]]:
    """Public: which outside sign-in buttons the page may enable."""
    return {"providers": settings.oauth_providers}


@router.get("/oauth/{provider}/start")
async def oauth_start(provider: str, service: Literal["platform", "surveys"] = "platform") -> Response:
    """Public: send the browser to the provider's consent page."""
    _known_provider(provider)
    try:
        start = oauth_service.begin(provider, service)
    except oauth_service.OAuthFlowError as exc:
        return _oauth_redirect(service, error=exc.code)
    response = RedirectResponse(start.url, status_code=302)
    response.headers["Cache-Control"] = "no-store"
    response.set_cookie(
        oauth_service.STATE_COOKIE,
        start.cookie_value,
        max_age=settings.OAUTH_STATE_TTL_MINUTES * 60,
        httponly=True,
        secure=settings.APP_PUBLIC_URL.strip().lower().startswith("https://"),
        samesite="lax",
        path="/",
    )
    return response


@router.get("/oauth/{provider}/callback")
async def oauth_callback(
    provider: str,
    request: Request,
    session: DbSession,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
) -> Response:
    """Public: the provider returns here; the person goes on to the web app with a token or an error."""
    _known_provider(provider)
    service = "platform"
    try:
        flow_state = oauth_service.read_state(request.cookies.get(oauth_service.STATE_COOKIE), provider, state)
        service = flow_state.service
        if error or not code:
            raise oauth_service.OAuthFlowError(
                oauth_service.ERROR_DENIED if error == "access_denied" else oauth_service.ERROR_FAILED
            )
        result = await oauth_service.complete(
            session,
            provider,
            state=flow_state,
            state_value=state or "",
            code=code,
        )
    except oauth_service.OAuthFlowError as exc:
        return _oauth_redirect(service, error=exc.code)
    return _oauth_redirect(service, token=result.token, new_user=result.is_new_user)


@router.post("/register", response_model=TokenResponse, status_code=201)
async def register(
    payload: RegisterRequest, session: DbSession, background_tasks: BackgroundTasks
) -> TokenResponse:
    token, delivery = await auth_service.register(session, payload)
    if delivery is not None:
        # Sent after the response, so a slow mail server does not hold up sign-up
        background_tasks.add_task(auth_service.deliver_email_verification, delivery)
    return token


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, session: DbSession) -> TokenResponse:
    return await auth_service.login(session, payload)


@router.post("/token", response_model=TokenResponse)
async def token_login(
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    session: DbSession,
) -> TokenResponse:
    payload = LoginRequest(email=form_data.username, password=form_data.password)
    return await auth_service.login(session, payload)


@router.get("/activation/{token}", response_model=AccountActivationInfo)
async def get_activation(token: str, session: DbSession) -> AccountActivationInfo:
    """Public: data of an account pre-created by an organization owner (token from the email)."""
    return await auth_service.get_activation_info(session, token)


@router.post("/activation/{token}", response_model=TokenResponse)
async def activate_account(
    token: str, payload: ActivateAccountRequest, session: DbSession
) -> TokenResponse:
    """Public: confirm the account, set a password and log in."""
    return await auth_service.activate_account(session, token, payload)


@router.post("/password-reset", status_code=204)
async def request_password_reset(
    payload: PasswordResetRequest, session: DbSession, background_tasks: BackgroundTasks
) -> Response:
    """Public: email a one-time link for setting a new password.

    Always answers 204, whether or not the email is registered. The email is sent after the response,
    so the response time does not give the answer away either.
    """
    delivery = await auth_service.request_password_reset(session, payload.email, payload.service)
    if delivery is not None:
        background_tasks.add_task(auth_service.deliver_password_reset, delivery)
    return Response(status_code=204)


@router.get("/password-reset/{token}", status_code=204)
async def check_password_reset(token: str, session: DbSession) -> Response:
    """Public: is the link still valid (so the page can say so before asking for a password)."""
    await auth_service.check_password_reset_token(session, token)
    return Response(status_code=204)


@router.post("/password-reset/{token}", status_code=204)
async def confirm_password_reset(
    token: str, payload: PasswordResetConfirm, session: DbSession
) -> Response:
    """Public: set a new password by the link from the email."""
    await auth_service.confirm_password_reset(session, token, payload)
    return Response(status_code=204)


@router.post("/email-verification/{token}", status_code=204)
async def confirm_email_verification(token: str, session: DbSession) -> Response:
    """Public: confirm the mailbox by the link from the email (POST, so mail scanners opening links do not use it up)."""
    await auth_service.confirm_email_verification(session, token)
    return Response(status_code=204)


@router.post("/me/email-verification", status_code=204)
async def resend_email_verification(
    user: CurrentUser,
    session: DbSession,
    background_tasks: BackgroundTasks,
    payload: EmailVerificationRequest | None = None,
) -> Response:
    """Send the confirmation link again (429 if one was sent a moment ago; 204 and nothing sent if already confirmed)."""
    service = payload.service if payload else "platform"
    delivery = await auth_service.request_email_verification(session, user, service)
    if delivery is not None:
        background_tasks.add_task(auth_service.deliver_email_verification, delivery)
    return Response(status_code=204)


@router.get("/me", response_model=UserProfileResponse)
async def me(user: CurrentUser, session: DbSession) -> UserProfileResponse:
    return await auth_service.get_profile(session, user)


@router.patch("/me", response_model=UserProfileResponse)
async def update_me(
    payload: UpdateProfileRequest, user: CurrentUser, session: DbSession
) -> UserProfileResponse:
    """Change the signed-in person's first, last and middle name."""
    return await auth_service.update_profile(session, user, payload)


@router.put("/me/avatar-color", response_model=UserProfileResponse)
async def set_my_avatar_color(
    payload: AvatarColorRequest, user: CurrentUser, session: DbSession
) -> UserProfileResponse:
    """Choose the colour of the letter avatar; teammates see it too."""
    return await auth_service.set_avatar_color(session, user, payload.color)


@router.post("/me/avatar", response_model=UserProfileResponse)
async def upload_my_avatar(
    user: CurrentUser, session: DbSession, file: UploadFile = File(...)
) -> UserProfileResponse:
    """Set the profile photo (JPEG, PNG or WebP up to AVATAR_MAX_BYTES)."""
    await avatar_service.set_avatar(session, user, file)
    return await auth_service.get_profile(session, user)


@router.delete("/me/avatar", response_model=UserProfileResponse)
async def delete_my_avatar(user: CurrentUser, session: DbSession) -> UserProfileResponse:
    """Remove the profile photo."""
    await avatar_service.remove_avatar(session, user)
    return await auth_service.get_profile(session, user)


@router.put("/me/onboarding", response_model=OnboardingState)
async def submit_onboarding_survey(
    payload: OnboardingSurveyRequest, user: CurrentUser, session: DbSession
) -> OnboardingState:
    """Save the answers of the first-visit questionnaire (who, what for, where from)."""
    return await onboarding_service.submit_survey(session, user, payload)


@router.post("/me/onboarding/dismiss", response_model=OnboardingState)
async def dismiss_onboarding_survey(user: CurrentUser, session: DbSession) -> OnboardingState:
    """Close the questionnaire without answering; only for accounts that predate it (403 otherwise)."""
    return await onboarding_service.dismiss_survey(session, user)


@router.patch("/me/tour", response_model=OnboardingState)
async def update_tour(
    payload: TourUpdateRequest, user: CurrentUser, session: DbSession
) -> OnboardingState:
    """Remember the answer to the tour offer and how far the person got."""
    return await onboarding_service.update_tour(session, user, payload)


@router.post("/me/password", status_code=204)
async def change_my_password(
    payload: ChangePasswordRequest, user: CurrentUser, session: DbSession
) -> Response:
    """Change the password of the signed-in person (the current one is required)."""
    await auth_service.change_password(session, user, payload)
    return Response(status_code=204)


@router.post("/me/delete", status_code=204)
async def delete_my_account(
    payload: DeleteAccountRequest, user: CurrentUser, session: DbSession
) -> Response:
    """Delete the signed-in person's account with all their data (the password is required).

    204 — deleted. 409 — they own an organization other people belong to, or a paid plan is
    running (``active_subscription``). With a paid plan and ``defer_until_subscription_ends`` the
    account is scheduled instead: 202 with the date it will be deleted."""
    outcome = await account_deletion_service.delete_account(session, user, payload)
    if outcome.deleted:
        return Response(status_code=204)
    return JSONResponse(
        status_code=202,
        content={"status": "scheduled", "delete_at": outcome.delete_at.isoformat()},
    )


@router.post("/me/delete/cancel", status_code=204)
async def cancel_my_account_deletion(user: CurrentUser, session: DbSession) -> Response:
    """Take back a scheduled deletion. Renewal of the plan stays off until it is resumed."""
    await account_deletion_service.cancel_scheduled_deletion(session, user)
    return Response(status_code=204)
