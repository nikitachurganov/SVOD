from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.core.name_utils import normalize_name_part

# The questionnaire shown right after sign-up. One answer per question; «Другое» opens a free text.
# The labels live in src/components/onboarding/onboardingOptions.ts and app/constants/onboarding_labels.py.
Occupation = Literal[
    "marketing",
    "business",
    "product",
    "research",
    "hr",
    "sales",
    "teacher",
    "student",
    "personal",
    "other",
]
Purpose = Literal[
    "audience",
    "idea",
    "feedback",
    "employees",
    "study",
    "registration",
    "voting",
    "explore",
    "other",
]
Source = Literal["search", "threads", "instagram", "recommendation", "respondent", "article", "other"]
TourStatus = Literal["pending", "accepted", "declined", "completed"]

OTHER = "other"
OTHER_MAX_LENGTH = 200


class OnboardingSurveyRequest(BaseModel):
    """Answers of the first-visit questionnaire; the free text is kept only next to «Другое»."""

    occupation: Occupation
    occupation_other: str | None = Field(None, max_length=OTHER_MAX_LENGTH)
    purpose: Purpose
    purpose_other: str | None = Field(None, max_length=OTHER_MAX_LENGTH)
    source: Source
    source_other: str | None = Field(None, max_length=OTHER_MAX_LENGTH)

    @field_validator("occupation_other", "purpose_other", "source_other", mode="before")
    @classmethod
    def normalize_free_text(cls, value: str | None) -> str | None:
        return normalize_name_part(value) if isinstance(value, str) else None


class TourUpdateRequest(BaseModel):
    status: TourStatus
    # Where the tour stopped, so it can continue from there; the steps are defined by the web client
    step: str | None = Field(None, max_length=64)
