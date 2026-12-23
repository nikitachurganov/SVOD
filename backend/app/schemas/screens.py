"""Wire format for the linear, versioned screen study."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field

Device = Literal["desktop", "mobile"]
Key = Annotated[str, Field(pattern=r"^[a-zA-Z0-9_-]{1,80}$")]
Label = Annotated[str, Field(max_length=2000)]


class Schema(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class Option(Schema):
    id: Key
    label: Label


class Question(Schema):
    id: Key
    type: Literal["shortText", "longText", "radio", "checkbox", "rating", "yesNo"]
    label: Label
    required: bool = False
    options: list[Option] = Field(default_factory=list, max_length=100)
    criteria: Label = ""
    metric: Literal["", "recall", "accuracy", "emotion", "intensity", "match"] = ""


class Questions(Schema):
    id: Key
    type: Literal["questions"]
    fields: list[Question] = Field(max_length=50)


class End(Schema):
    mode: Literal["timer", "first_click", "manual"]
    timeoutMs: int | None = Field(default=None, ge=0, le=86400000)
    allowNotFound: bool = False


class Maps(Schema):
    clicks: bool
    scroll: bool


class Material(Schema):
    id: Key
    type: Literal["material"]
    instruction: Label
    assets: dict[Device, UUID]
    end: End
    maps: Maps
    fields: list[Question] = Field(default_factory=list, max_length=50)
    beforeFields: list[Question] = Field(default_factory=list, max_length=50)


class Draft(Schema):
    name: str = Field(max_length=500)
    welcomeTitle: str | None = Field(default=None, max_length=500)
    welcome: Label
    devices: list[Device] = Field(max_length=2)
    scale: bool
    steps: list[Annotated[Material | Questions, Field(discriminator="type")]] = Field(
        max_length=150
    )

    def verify(self, publishing: bool):
        def check(ok, message, step=None):
            if not ok:
                raise HTTPException(
                    422, {"code": "invalid_draft", "step_id": step, "message": message}
                )

        seen = set()
        if publishing:
            check(self.name.strip(), "Укажите название")
            check(self.devices, "Выберите устройство")
            check(any(isinstance(s, Material) for s in self.steps), "Добавьте материал")
        for s in self.steps:
            check(s.id not in seen, "Повтор шага", s.id)
            seen.add(s.id)
            fields = s.beforeFields + s.fields if isinstance(s, Material) else s.fields
            check(len(fields) <= 50, "На странице может быть не больше 50 вопросов", s.id)
            for f in fields:
                check(
                    f.id not in seen
                    and f.id not in ("__proto__", "constructor", "prototype"),
                    "Повтор вопроса",
                    s.id,
                )
                seen.add(f.id)
                if publishing:
                    check(f.label.strip(), "Укажите текст вопроса", s.id)
                    if f.type in ("radio", "checkbox"):
                        check(
                            len(f.options) >= 2
                            and all(o.label.strip() for o in f.options)
                            and len({o.id for o in f.options}) == len(f.options),
                            "Проверьте варианты ответа",
                            s.id,
                        )
                    if f.metric in ("accuracy", "recall"):
                        check(
                            f.criteria.strip()
                            and f.type in ("shortText", "longText"),
                            "Укажите критерии оценки текста",
                            s.id,
                        )
            if not publishing:
                continue
            if isinstance(s, Questions):
                check(s.fields, "Добавьте вопрос или удалите пустой шаг", s.id)
            else:
                check(
                    s.assets
                    and (self.scale or all(d in s.assets for d in self.devices)),
                    "Не хватает изображения для выбранного устройства",
                    s.id,
                )
                if s.end.mode == "timer" or (
                    s.end.mode == "first_click" and s.end.timeoutMs is not None
                ):
                    check(
                        s.end.timeoutMs and s.end.timeoutMs >= 1000,
                        "Минимальное время — 1 секунда",
                        s.id,
                    )
        return self.model_dump(mode="json")

    def publication_snapshot(self):
        snapshot = self.verify(True)
        steps = []
        for step in snapshot["steps"]:
            before = step.pop("beforeFields", [])
            if before:
                # Question IDs are unique across the draft and distinct from all step IDs.
                steps.append({"id": before[0]["id"], "type": "questions", "fields": before})
            steps.append(step)
        snapshot["steps"] = steps
        return snapshot


class Creation(Schema):
    organization_id: UUID
    project_id: UUID | None = None
    draft: Draft


class Revision(Schema):
    revision: int


class Save(Revision):
    draft: Draft


class Start(Schema):
    device: Device
    version: int


class Event(Schema):
    id: UUID
    seq: int = Field(ge=1, le=1000000)
    type: Literal["shown", "scroll", "tap", "end"]
    elapsedMs: int = Field(ge=0, le=2147483647)
    x: float | None = Field(default=None, ge=0, le=1)
    y: float | None = Field(default=None, ge=0, le=1)
    pointer: Literal["mouse", "touch", "pen"] | None = None
    marks: list[Literal[25, 50, 75, 100]] = Field(default_factory=list, max_length=4)
    maxDepth: float = Field(default=0, ge=0, le=1)
    reason: Literal["manual", "not_found", "timeout"] | None = None


class Batch(Schema):
    stepId: Key
    events: list[Event] = Field(min_length=1, max_length=100)
    # A self-paced page submits its answers together with the end of the view.
    answers: dict[Key, object] | None = None


class Answers(Schema):
    stepId: Key
    answers: dict[Key, object]


class Analysis(Schema):
    version: int
    kind: Literal["evaluate", "summary"]
    model: str | None = Field(default=None, max_length=150)
    revision: str = ""


class Correction(Revision):
    criterion: Literal["accuracy", "brand", "product", "benefit"]
    value: Literal["exact", "partial", "wrong", "yes", "no"]
