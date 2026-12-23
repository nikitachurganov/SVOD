from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field


class Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class ViewOptions(BaseModel):
    response_id: UUID | None = None
    field_id: str | None = Field(None, min_length=1, max_length=256)
    limit: int | None = Field(None, ge=1, le=200)
    offset: int = Field(0, ge=0)
    flagged: bool | None = None
    order: Literal["newest", "oldest"] = "newest"
    row: str | None = Field(None, min_length=1, max_length=100)
    col: str | None = Field(None, min_length=1, max_length=100)


class Page(BaseModel):
    page: int = Field(1, ge=1)
    page_size: int = Field(25, ge=1, le=100)
    start: date | None = None
    end: date | None = None


class Payments(Page):
    ids_only: bool = False
    mode: Literal["income", "all", "review"] = "income"
    q: str = Field("", max_length=320)
    status: str | None = None
    applied: bool | None = None
    refund: Literal["none", "partial", "full"] | None = None
    plan: str | None = None
    organization_id: UUID | None = None
    user_id: UUID | None = None
    test: bool | None = None


class Refunds(Page):
    status: str = "open"
    q: str = Field("", max_length=320)
    source: Literal["web", "mail"] | None = None
    assignee_id: UUID | None = None
    organization_id: UUID | None = None
    payment_id: UUID | None = None
    overdue: bool = False


class CommandInput(Input):
    key: UUID


class Apply(CommandInput):
    full_name: str = Field(min_length=1, max_length=255)
    reason: Literal["mistake", "duplicate", "missing", "cancel", "other"]
    comment: str = Field("", max_length=1000)


class Mail(Apply):
    payment_id: UUID
    submitted_at: AwareDatetime


class Reply(CommandInput):
    version: int = Field(ge=1)
    message: str = Field(min_length=1, max_length=1000)


class Action(CommandInput):
    version: int = Field(ge=1)
    action: Literal[
        "claim",
        "assign",
        "reply",
        "clarify",
        "note",
        "mail_reply",
        "approve",
        "reject",
        "link",
        "reconcile",
        "reopen",
    ]
    message: str = Field("", max_length=1000)
    assignee_id: UUID | None = None
    amount_kopecks: int | None = Field(None, strict=True, gt=0)
    refund_id: str | None = Field(None, pattern=r"^[a-zA-Z0-9_-]{1,64}$")


class Start(Input):
    reason: str = Field(min_length=1, max_length=300)


class End(Input):
    result: Literal["reproduced", "limited", "not_reproduced"] | None = None
    note: str = Field("", max_length=1000)


class Telegram(Input):
    telegram_id: int | None = None
    preferences: list[str] = Field(default_factory=list, max_length=15)
