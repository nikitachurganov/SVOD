from typing import Annotated, Any
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints, field_validator


class SurveyTemplateItem(BaseModel):
    id: str
    name: str
    description: str
    methodology_id: str
    questions_count: int


class SurveyTemplateDetail(SurveyTemplateItem):
    pages: list[dict[str, Any]]
    methodology_meta: dict[str, Any]


class TemplateRecommendationRequest(BaseModel):
    organization_id: UUID
    brief: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class TemplateRecommendation(SurveyTemplateItem):
    reason: str


class CreateSurveyFromTemplateRequest(BaseModel):
    template_id: str
    organization_id: str
    project_id: str | None = None
    name: str = Field(min_length=1, max_length=500)

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Укажите название опроса")
        return value
