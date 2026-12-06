"""Russian labels of the sign-up questionnaire answers, for the administrator's Excel export.

The same labels are in src/components/onboarding/onboardingOptions.ts (the form and the admin table).
The legacy codes are answers to the first version of the questionnaire, still stored for older accounts.
"""

OCCUPATION_LABELS: dict[str, str] = {
    "marketing": "Занимаюсь маркетингом, рекламой или PR",
    "business": "Веду свой бизнес",
    "product": "Управляю продуктом или проектами",
    "research": "Занимаюсь исследованиями или аналитикой",
    "hr": "Работаю в HR или внутренних коммуникациях",
    "sales": "Работаю с клиентами или в продажах",
    "teacher": "Преподаю",
    "student": "Учусь",
    "personal": "Использую для личных задач",
    "other": "Другое",
    # The first questionnaire
    "researcher": "Исследователь, учёный",
    "marketer": "Маркетолог, аналитик",
}

PURPOSE_LABELS: dict[str, str] = {
    "audience": "Изучить целевую аудиторию или спрос",
    "idea": "Проверить идею продукта или услуги",
    "feedback": "Собрать отзывы клиентов",
    "employees": "Опросить сотрудников",
    "study": "Провести исследование для учёбы или науки",
    "registration": "Собрать заявки или зарегистрировать участников",
    "voting": "Устроить голосование или договориться о чём-то в группе",
    "explore": "Пока хочу посмотреть, как работает СВОД",
    "other": "Другое",
    # The first questionnaire
    "science": "Научное исследование",
    "marketing": "Маркетинг и исследование рынка",
    "hr": "Опросы сотрудников (HR)",
    "customer_service": "Обратная связь от клиентов",
    "events": "Мероприятия и регистрации",
}

SOURCE_LABELS: dict[str, str] = {
    "search": "В поисковой выдаче браузера",
    "threads": "В Threads",
    "instagram": "В Instagram",
    "recommendation": "По рекомендации",
    "respondent": "Проходил(а) опрос, созданный в СВОД",
    "article": "В статье, подборке или обзоре",
    "other": "Другое",
    # The first questionnaire
    "social": "Соцсети",
    "telegram": "Telegram",
    "blog": "Статья или блог",
    "university": "Университет, преподаватель",
    "ads": "Реклама",
}


def answer_text(labels: dict[str, str], code: str | None, other: str | None) -> str:
    """«Другое: свой текст», the label of the code, or the code itself when it is unknown."""
    if not code:
        return ""
    label = labels.get(code, code)
    return f"{label}: {other}" if other else label
