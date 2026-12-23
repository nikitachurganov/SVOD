from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import Field, SecretStr, ValidationInfo, field_validator, model_validator
from pydantic_settings import BaseSettings

TokenPrice = Annotated[float, Field(gt=0, allow_inf_nan=False)]


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/myapp"
    SECRET_KEY: str = "change-me"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    # Include local Vite dev server; browsers send OPTIONS preflight — wrong list → 400 on OPTIONS.
    CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "https://servicedev.space",
    ]
    FILE_STORAGE_BACKEND: str = "s3"
    S3_ENDPOINT_URL: str = "http://localhost:9000"
    S3_PUBLIC_ENDPOINT_URL: str = "http://localhost:9000"
    S3_REGION: str = "us-east-1"
    S3_BUCKET: str = "svod-private"
    S3_ACCESS_KEY_ID: str = "minio"
    S3_SECRET_ACCESS_KEY: str = "minio-secret"
    S3_PRESIGNED_URL_SECONDS: int = 900
    # Profile photo (JPEG/PNG/WebP)
    AVATAR_MAX_BYTES: int = 2 * 1024 * 1024
    # Credentials are read by the hourly exporter only. Recording does not require them.
    METRIKA_INTERNAL_EMAILS: list[str] = []
    METRIKA_COUNTER_ID: int = 0
    METRIKA_TOKEN: str = ""
    METRIKA_EXPORT_FROM: str = ""
    METRIKA_TARGETS: dict[str, str] = {}
    WORKER_METRICS_PORT: int = 9101

    AI_PROVIDER: Literal["openrouter", "selectel"] = "openrouter"
    SELECTEL_API_KEY: SecretStr = SecretStr("")
    # Optional Selectel catalog alias for the base model. The app keeps its existing model ID.
    SELECTEL_MODEL: str = ""
    # Model ID -> (input, output) prices per million tokens, including taxes, in roubles.
    SELECTEL_TOKEN_PRICES_RUB: dict[str, tuple[TokenPrice, TokenPrice]] = {}
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_MODEL: str = "z-ai/glm-5.3-flash"
    # Reasoning effort for OpenRouter (minimal|low|medium|high); empty — provider default.
    # Our prompts ask for structured JSON, long hidden reasoning only eats the token budget.
    OPENROUTER_REASONING_EFFORT: str = "low"
    # HTTP proxies to OpenRouter, comma-separated, the main one first: when a proxy cannot be reached
    # the next one is tried. Empty: no proxy of our own (HTTPS_PROXY from the environment still applies).
    OPENROUTER_PROXIES: str = ""
    # Public URL of the web app — used to build links in emails (account activation etc.)
    APP_PUBLIC_URL: str = "http://localhost:5173"
    INVITATION_TTL_DAYS: int = 7
    # Public URL of the standalone surveys service: password reset links for its users point here.
    # Empty — the links use APP_PUBLIC_URL.
    SURVEYS_APP_PUBLIC_URL: str = ""
    # Public Streamable HTTP endpoint. Empty disables new external MCP access.
    MCP_PUBLIC_URL: str = ""
    # Exact additional OAuth callback URLs for MCP clients.
    MCP_REDIRECT_URIS: list[str] = []
    # Sign-in through Yandex ID. Offered only when both the client id and the secret are set.
    # Redirect URI to register at the provider:
    #   <OAUTH_REDIRECT_BASE_URL>/auth/oauth/yandex/callback
    OAUTH_YANDEX_CLIENT_ID: str = ""
    OAUTH_YANDEX_CLIENT_SECRET: str = ""
    # Public address of this API as the browser sees it. Empty: <APP_PUBLIC_URL>/api (nginx proxy).
    OAUTH_REDIRECT_BASE_URL: str = ""
    OAUTH_STATE_TTL_MINUTES: int = 10
    PASSWORD_RESET_TTL_MINUTES: int = 60
    # A new reset email for the same account is not sent more often than this
    PASSWORD_RESET_COOLDOWN_SECONDS: int = 60
    EMAIL_VERIFICATION_TTL_HOURS: int = 48
    # A new confirmation email for the same account is not sent more often than this
    EMAIL_VERIFICATION_COOLDOWN_SECONDS: int = 60
    # Outgoing mail. Empty SMTP_HOST disables sending: the owner copies the link manually.
    SMTP_HOST: str = ""
    SMTP_PORT: int = 465
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    # "ssl" (implicit TLS, usually 465) | "starttls" (usually 587) | "none"
    SMTP_SECURITY: str = "ssl"
    SMTP_TIMEOUT_SECONDS: float = 15.0
    # Plans, quotas and the admin panel. Off: nobody is limited, as before billing existed.
    BILLING_ENABLED: bool = False
    # With BILLING_ENABLED, off is the "shadow mode": usage is counted and reported, nothing is blocked.
    BILLING_ENFORCE: bool = False
    # The price of the paid plan by seats (docs/TARIFFS_FINAL.md): 690 / 300 / 300 / 420 ₽, the year -12 %.
    # Off: the old per-person price and one seat. Turn on together with the new offer and price page.
    SEAT_PRICING_ENABLED: bool = False
    # The model of docs/MONETIZATION_TEAM_SPEC.md: the plan, the balances and the rights belong to a
    # team (free 150 000 a month, a pack of 99 ₽, two subscriptions). Needs BILLING_ENABLED. Turn it on
    # only after the existing teams are moved over (spec, section 6, item 6).
    TEAM_BILLING_ENABLED: bool = False
    # Strong models a team with Токены+ may choose, comma-separated OpenRouter ids, the first is the
    # recommended one. Chosen from the measurements of docs/TARIFFS_FINAL.md (section 10): glm-5.3 costs
    # ~81 ₽ per million tokens and keeps every tariff above 50 % margin even at full use; gpt-5.4-mini
    # (~140 ₽) keeps all of them in the plus. qwen3.7-plus is left out: its answers are cut off at the
    # current token limits. Empty: only the base model. Re-measure after a week of real use.
    AI_STRONG_MODELS: str = "z-ai/glm-5.3,openai/gpt-5.4-mini"
    # How long a paid plan keeps working after a failed renewal
    BILLING_PAST_DUE_GRACE_DAYS: int = 3
    # The free trial of the paid plan, given once to a person
    BILLING_TRIAL_DAYS: int = 14
    # How often the worker looks for expired subscriptions, reminders and scheduled deletions
    BILLING_TICK_SECONDS: int = 300
    SUPPORT_ADMIN_IDS: str = ""  # comma separated UUIDs, * for all platform admins
    SUPPORT_PAYMENTS: bool = False
    SUPPORT_VIEW: bool = False
    SUPPORT_REFUNDS: bool = False
    SUPPORT_TELEGRAM: bool = False
    SUPPORT_BOT_TOKEN: str = ""
    # Where requests for a paid plan are announced (empty: they are only seen in the admin page)
    ADMIN_NOTIFY_EMAIL: str = ""
    # YooKassa online payments: both the shop id and the secret key must be set to accept money
    YOOKASSA_SHOP_ID: str = ""
    YOOKASSA_SECRET_KEY: str = ""
    YOOKASSA_API_URL: str = "https://api.yookassa.ru/v3"
    # Where the person comes back after paying (empty: the subscription tab of the surveys service)
    YOOKASSA_RETURN_URL: str = ""
    # Take notifications only from YooKassa's addresses; each one is re-checked through the API anyway
    YOOKASSA_VERIFY_WEBHOOK_IP: bool = True
    # A payment that is still open after this long is left to the provider and no longer polled
    PAYMENT_PENDING_GIVE_UP_HOURS: int = 72
    # A management key of OpenRouter (not the usual one): lets the worker watch the credit balance.
    # Empty: the balance is not watched, only the failures of the AI calls themselves.
    OPENROUTER_MANAGEMENT_KEY: str = ""
    # The worker warns when the remaining OpenRouter credit falls below this, USD
    OPENROUTER_LOW_BALANCE_USD: float = 5.0
    # The same operational alert is mailed again no sooner than this
    OPS_ALERT_COOLDOWN_MINUTES: int = 360
    # What an AI action cost when OpenRouter did not report it, USD per million tokens
    OPENROUTER_PRICE_IN_USD_PER_M: float = 0.17
    OPENROUTER_PRICE_OUT_USD_PER_M: float = 0.60
    # Roubles per dollar for the AI budgets, with the ~10 % surcharge for topping OpenRouter up from Russia
    AI_COST_RUB_PER_USD: float = 90.0
    # Cap on the AI spending of the whole service per rolling 24 hours, USD. 0 — no cap.
    AI_DAILY_BUDGET_USD: float = 0.0
    # Survey drafts generated for anonymous visitors of the landing (svodservice.ru). 0 — no limit.
    LANDING_DEMO_PER_IP_PER_HOUR: int = 5
    LANDING_DEMO_PER_DAY: int = 300
    LANDING_DEMO_MAX_QUESTIONS: int = 15
    # How long the link «continue in the service» keeps a generated draft
    LANDING_DEMO_DRAFT_TTL_DAYS: int = 7

    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
        # Allows a seamless migration while legacy GIGACHAT_* variables remain in .env.
        "extra": "ignore",
        "hide_input_in_errors": True,
    }

    @field_validator("MCP_PUBLIC_URL")
    @classmethod
    def validate_mcp_public_url(cls, value: str, info: ValidationInfo) -> str:
        value = value.strip().rstrip("/")
        if not value:
            return value
        url = urlsplit(value)
        local = url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1", "::1")
        if (
            (url.scheme != "https" and not local) or url.hostname is None
            or url.username is not None or url.password is not None
            or url.path not in ("/mcp", "/api/mcp") or url.query or url.fragment or len(value) > 500
            or not value.isascii() or any(char.isspace() for char in value)
        ):
            raise ValueError("MCP_PUBLIC_URL must be an HTTPS MCP endpoint or use local loopback for development")
        if not local and len(info.data.get("SECRET_KEY", "")) < 32:
            raise ValueError("External MCP requires a SECRET_KEY of at least 32 characters")
        return value

    @field_validator("OPENROUTER_MODEL")
    @classmethod
    def _must_not_be_empty(cls, value: str) -> str:
        if not value or not value.strip():
            raise ValueError("must not be empty")
        return value

    @model_validator(mode="after")
    def validate_ai_provider(self) -> "Settings":
        if self.AI_PROVIDER == "openrouter":
            if not self.OPENROUTER_API_KEY.strip():
                raise ValueError("OPENROUTER_API_KEY is required for OpenRouter")
            return self

        if not self.SELECTEL_API_KEY.get_secret_value().strip():
            raise ValueError("SELECTEL_API_KEY is required for Selectel")
        models = {self.OPENROUTER_MODEL}
        if self.TEAM_BILLING_ENABLED:
            models.update(model.strip() for model in self.AI_STRONG_MODELS.split(",") if model.strip())
        missing = models.difference(self.SELECTEL_TOKEN_PRICES_RUB)
        if missing:
            raise ValueError(f"SELECTEL_TOKEN_PRICES_RUB is missing {', '.join(sorted(missing))}")
        if not 0 < self.AI_COST_RUB_PER_USD < float("inf"):
            raise ValueError("AI_COST_RUB_PER_USD must be positive and finite for Selectel")
        return self

    @property
    def oauth_providers(self) -> list[str]:
        providers = []
        if self.OAUTH_YANDEX_CLIENT_ID.strip() and self.OAUTH_YANDEX_CLIENT_SECRET.strip():
            providers.append("yandex")
        return providers

    @property
    def payments_enabled(self) -> bool:
        """Online payment is offered only with plans on and both YooKassa credentials set."""
        return bool(
            self.BILLING_ENABLED and self.YOOKASSA_SHOP_ID.strip() and self.YOOKASSA_SECRET_KEY.strip()
        )


settings = Settings()
