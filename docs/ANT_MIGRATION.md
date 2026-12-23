# Отказ от Ant Design в СВОДе

## Третья итерация · Завершение миграции

Удалены все 80 оставшихся JSX-вызовов из 42 файлов, пять графиков переведены на HTML и SVG. В зависимостях приложения и файле блокировки больше нет `antd`, `@ant-design/*` и `@antv/*`. Прежние списки ниже сохранены как история миграции.

| Область | Реализация |
| --- | --- |
| Заявки, пользователи, тарифы, ответы, перекрёстные таблицы | [DataTable](../src/components/ui/DataTable.tsx) с группами столбцов, сортировкой, итоговыми строками и серверной пагинацией |
| Состояния, метрики, прогресс, навигация, раскрывающиеся блоки | [Компоненты отображения](../src/components/ui/display.tsx) |
| Окна и боковые панели | [AppModal](../src/shared/ui/AppModal.tsx) и [Drawer](../src/components/ui/drawer.tsx) на Radix Dialog |
| Обучение | [Tour](../src/components/ui/tour.tsx) с подсветкой цели |
| Аналитика | [Ответы и распределения](../src/shared/ui/survey/SurveyCharts.tsx), [динамика пользователей](../src/components/admin/AdminUserCharts.tsx) |
| Публикация опроса | [ShareSurveyModal](../src/shared/ui/survey/ShareSurveyModal.tsx) с локальной генерацией QR через qrcode.react и скачиванием PNG |

Стили используют [токены СВОДа](../src/components/ui/display.css). Проверки находятся в `scripts/test-design.mjs`, примеры в Storybook → Reports → Results. Серверные контракты не менялись.

## Вторая итерация · Поля форм

В приложении осталось **80 мест прямого использования компонентов antd в 42 файлах**. Это 18 имён с учётом вложенных компонентов. Из 353 мест первой итерации убраны 259 прямых использований и 14 назначений адаптеров Formily. Подробный список в разделе «Первая итерация» сохранён для сравнения.

| Сценарий | Реализация СВОДа |
| --- | --- |
| Ввод текста, пароля и чисел, многострочный ответ | [Input](../src/components/ui/input.tsx), [текстовые поля](../src/components/ui/fields/text.tsx) |
| Поиск, выбор из списка, автодополнение | [Select](../src/components/ui/fields/select.tsx), [простые списки](../src/shared/ui/OptionsSelect.tsx) |
| Дата, время, период | [Поля](../src/components/ui/pickers.tsx), [календарь и выбор времени](../src/components/ui/fields/calendar.tsx) |
| Чекбокс, радио, переключатель, шкала и звёзды | [Поля выбора](../src/components/ui/fields/choices.tsx) |
| Выбор и перетаскивание файлов | [FileInput](../src/components/ui/fields/upload.tsx) |
| Подписи, ошибки и валидация | [Form](../src/components/ui/fields/form.tsx), [адаптеры Formily](../src/shared/formily/components/Fields.tsx) |

Поведение полей перенесено из Pari CRM в React. [Общие стили](../src/components/ui/form-fields.css) используют токены СВОДа. Время можно задать с точностью до минуты. Formily сохраняет строковые значения, прежний редактор продолжает получать даты в формате Date. Выбор, проверка и удаление файлов работают в интерфейсе. Сервер по-прежнему пропускает файловые ответы при сохранении JSON.

Вместо @formily/antd-v5 подключены компоненты СВОДа. Для управления значениями и правилами обычных форм используется @rc-component/form без визуальных компонентов Ant. В Storybook раздел Form → Controls содержит примеры Survey, Contact и Attachments. Команда `npm run design:browser` проверяет их в обеих темах после сборки Storybook.

| Что осталось в antd | Мест |
| --- | ---: |
| Таблицы и их итоговые строки | 22 |
| Empty и Result | 24 |
| Statistic, Progress и Descriptions | 16 |
| Drawer и Modal | 6 |
| Collapse, Breadcrumb, Steps, Tour и Anchor | 8 |
| QRCode и ConfigProvider | 4 |

В подсчёт прямых JSX-вызовов не входят внутренние элементы библиотеки (например, встроенные фильтры таблиц), графики из @ant-design/charts и вызовы API.

## Первая итерация · 22 декабря 2026 года

В исходном аудите было 640 мест использования в 121 файле. После замены осталось 353 в 86 файлах. Убрано 287 мест (44,8 %). Из 59 имён компонентов осталось 40.

Подсчёт включает JSX и назначения в схеме Formily в `src`. Вложенные компоненты учитываются отдельно. Ветки условий считаются разными местами, тег в цикле считается один раз. Вызовы обёрток повторно не учитываются. Количество мест не отражает размер сборки или объём оставшейся работы.

| Источник | Было | Осталось |
| --- | ---: | ---: |
| Прямое использование antd | 626 | 339 |
| Адаптеры Formily | 14 | 14 |

### Что уже заменено

- Общие кнопки, уведомления, вкладки и подтверждения используют компоненты СВОДа в обоих режимах оформления. Убраны прямые импорты иконок Ant.
- Карточки, теги, счётчики, аватар, подсказки, всплывающие панели, отдельная пагинация и состояния загрузки переведены на локальные компоненты. Встроенная пагинация таблиц пока зависит от Ant.
- Простые поля используют Input, AutoGrowInput и OptionsSelect. Для контрольных точек адаптива используется useMediaQuery.
- Обычные диалоги используют AppModal на базе Dialog. Сложные случаи с Ant изолированы в LegacyModal и отдельных экранах.

## Что доработать

| Группа | Мест | Сценарии |
| --- | ---: | --- |
| Поля ввода | 62 | Поля с очисткой и иконками, показ пароля, ввод чисел с ограничениями, счётчик символов и автоматическая высота. Проверить авторизацию, поиск и отправку форм по Enter. |
| Выбор из списка | 21 | Локальный и серверный поиск, очистка, произвольные значения, выбор роли с подписью и интеграция с Form.Item. |
| Переключатели и оценки | 75 | Собрать контролы с поддержкой групп, клавиатуры, частичного выбора и недоступных состояний. Проверить ответы в конструкторе и публичной анкете. |
| Даты и время | 9 | Заменить реализацию внутри pickers.tsx. Проверить ручной ввод, время, диапазоны, локаль и сохранение формата значения в Formily. |
| Формы | 101 | Перенести правила валидации, ошибки, связь подписей и полей, сброс значений и заблокированное состояние. Заменить адаптеры @formily/antd-v5, сохранив чтение существующих анкет. |
| Таблицы | 22 | Сохранить серверную сортировку, фильтры, постраничный вывод, фиксированные колонки и итоги. Проверить администрирование, тарифы, команду и аналитику. |
| Окна и панели | 6 | Перенести LegacyModal, полноэкранный предпросмотр и боковые панели. Учитывать фокус, прокрутку, вложенные календари, списки и привязки обучения. |
| Загрузка файлов | 5 | Сохранить проверку типа и размера, перетаскивание, сетевые ошибки, загрузку аватара и вложений в анкетах. |
| Навигация и обучение | 6 | Перенести переходы по документам, путь к разделу, шаги анкеты и подсветку элементов обучения. |
| Контент и состояния | 44 | Нужны состояния ошибки и пустого списка, раскрытие блоков, пары свойств, индикаторы квот, числовые показатели и экспорт QR-кода. |
| Оформление | 2 | Убрать провайдер и настройку темы после миграции зависимых компонентов. |

### Зависимости вне подсчёта

- API форм и темы — 14 вызовов Form.useForm, 4 Form.useWatch, один ConfigProvider.config и алгоритмы темы в `src/shared/context/theme.context.tsx`.
- Графики — Area в `src/components/admin/AdminUserCharts.tsx`, Pie и Column в `src/shared/ui/survey/SurveyCharts.tsx`. Для полного отказа от семейства Ant нужна замена `@ant-design/charts`.
- Storybook — App в окружении, поля в каталоге, истории Checkbox, RadioButton и Switch. Отдельно убрать сброс стилей Ant в приложении и Storybook.
- После переноса последнего компонента проверить типы из `antd/es`, стили `.ant-*`, тему, настройки сборки в `vite.config.ts`, зависимости и lock-файл. Иконки Ant всё ещё могут присутствовать транзитивно.

## Остаток по файлам

Пути указаны относительно корня репозитория. Номера строк относятся к снимку после первой итерации. Повтор строки означает несколько тегов в одной строке.

### Поля ввода

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `Input` | 21 | [src/components/admin/AdminUsersTab.tsx](../src/components/admin/AdminUsersTab.tsx#L463) · 463<br>[src/components/support/AuditFilters.tsx](../src/components/support/AuditFilters.tsx#L34) · 34<br>[src/components/support/SupportDesk.tsx](../src/components/support/SupportDesk.tsx#L386) · 386<br>[src/pages/AuthPage.classic.tsx](../src/pages/AuthPage.classic.tsx#L324) · 324, 393, 415, 419, 422<br>[src/pages/AuthPage.tsx](../src/pages/AuthPage.tsx#L386) · 386, 448, 522, 528, 531<br>[src/pages/SurveysPage.classic.tsx](../src/pages/SurveysPage.classic.tsx#L248) · 248<br>[src/pages/SurveysPage.tsx](../src/pages/SurveysPage.tsx#L244) · 244<br>[src/shared/formily/schemaMapper.ts](../src/shared/formily/schemaMapper.ts#L64) · 64, 74, 93, 115, 262<br>[src/shared/ui/ToolPanel.tsx](../src/shared/ui/ToolPanel.tsx#L242) · 242 |
| `Input.Password` | 16 | [src/pages/ActivateAccountPage.tsx](../src/pages/ActivateAccountPage.tsx#L162) · 162, 179<br>[src/pages/AuthPage.classic.tsx](../src/pages/AuthPage.classic.tsx#L340) · 340, 427, 430<br>[src/pages/AuthPage.tsx](../src/pages/AuthPage.tsx#L402) · 402, 535, 538<br>[src/pages/JoinOrganizationPage.tsx](../src/pages/JoinOrganizationPage.tsx#L218) · 218, 234<br>[src/pages/ProfilePage.tsx](../src/pages/ProfilePage.tsx#L283) · 283, 287, 304, 350<br>[src/pages/ResetPasswordPage.tsx](../src/pages/ResetPasswordPage.tsx#L119) · 119, 136 |
| `Input.TextArea` | 18 | [src/components/admin/AdminRequestsTab.tsx](../src/components/admin/AdminRequestsTab.tsx#L279) · 279, 305<br>[src/components/billing/PlanRequestModal.tsx](../src/components/billing/PlanRequestModal.tsx#L120) · 120<br>[src/components/layout/CreateOrganizationModal.tsx](../src/components/layout/CreateOrganizationModal.tsx#L149) · 149<br>[src/components/organization/InviteMemberModal.tsx](../src/components/organization/InviteMemberModal.tsx#L332) · 332<br>[src/components/organization/JoinRequestsTable.tsx](../src/components/organization/JoinRequestsTable.tsx#L182) · 182, 201<br>[src/components/organization/OrganizationSettingsSection.tsx](../src/components/organization/OrganizationSettingsSection.tsx#L211) · 211<br>[src/components/support/Refund.tsx](../src/components/support/Refund.tsx#L173) · 173, 254<br>[src/components/support/SupportDetails.tsx](../src/components/support/SupportDetails.tsx#L154) · 154, 361<br>[src/components/support/SupportView.tsx](../src/components/support/SupportView.tsx#L491) · 491<br>[src/pages/JoinOrganizationPage.tsx](../src/pages/JoinOrganizationPage.tsx#L244) · 244, 247<br>[src/pages/SurveysPage.tsx](../src/pages/SurveysPage.tsx#L346) · 346<br>[src/shared/formily/schemaMapper.ts](../src/shared/formily/schemaMapper.ts#L104) · 104<br>[src/shared/ui/survey/ProjectFormModal.tsx](../src/shared/ui/survey/ProjectFormModal.tsx#L128) · 128 |
| `InputNumber` | 7 | [src/components/admin/AdminRequestsTab.tsx](../src/components/admin/AdminRequestsTab.tsx#L276) · 276<br>[src/components/organization/MemberAiLimitInput.tsx](../src/components/organization/MemberAiLimitInput.tsx#L43) · 43<br>[src/shared/ui/form-builder/FieldTypeSettings.tsx](../src/shared/ui/form-builder/FieldTypeSettings.tsx#L131) · 131, 137, 143, 194, 201 |

### Выбор из списка

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `Select` | 19 | [src/components/admin/AdminDiagnostics.tsx](../src/components/admin/AdminDiagnostics.tsx#L77) · 77<br>[src/components/admin/AdminUsersTab.tsx](../src/components/admin/AdminUsersTab.tsx#L472) · 472<br>[src/components/organization/InviteMemberModal.tsx](../src/components/organization/InviteMemberModal.tsx#L301) · 301<br>[src/components/organization/JoinRequestsTable.tsx](../src/components/organization/JoinRequestsTable.tsx#L176) · 176<br>[src/components/support/AuditFilters.tsx](../src/components/support/AuditFilters.tsx#L40) · 40<br>[src/components/support/Refund.tsx](../src/components/support/Refund.tsx#L166) · 166<br>[src/components/support/SupportDesk.tsx](../src/components/support/SupportDesk.tsx#L392) · 392<br>[src/pages/ParticipantsPage.tsx](../src/pages/ParticipantsPage.tsx#L399) · 399<br>[src/shared/formily/components/FormilyChoiceInputs.tsx](../src/shared/formily/components/FormilyChoiceInputs.tsx#L106) · 106<br>[src/shared/formily/schemaMapper.ts](../src/shared/formily/schemaMapper.ts#L136) · 136<br>[src/shared/ui/form-builder/CountryCityInput.tsx](../src/shared/ui/form-builder/CountryCityInput.tsx#L157) · 157, 185<br>[src/shared/ui/form-builder/FieldTypeSettings.tsx](../src/shared/ui/form-builder/FieldTypeSettings.tsx#L82) · 82<br>[src/shared/ui/form-builder/FormPreviewModal.tsx](../src/shared/ui/form-builder/FormPreviewModal.tsx#L454) · 454<br>[src/shared/ui/form-builder/LocationInput.tsx](../src/shared/ui/form-builder/LocationInput.tsx#L157) · 157, 220<br>[src/shared/ui/survey/CreateSurveyModal.tsx](../src/shared/ui/survey/CreateSurveyModal.tsx#L105) · 105<br>[src/shared/ui/survey/SurveyQuantTab.tsx](../src/shared/ui/survey/SurveyQuantTab.tsx#L295) · 295, 305 |
| `AutoComplete` | 2 | [src/shared/ui/form-builder/LocationInput.tsx](../src/shared/ui/form-builder/LocationInput.tsx#L139) · 139, 183 |

### Переключатели и оценки

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `Checkbox` | 18 | [src/components/admin/AdminPhoneFilters.tsx](../src/components/admin/AdminPhoneFilters.tsx#L115) · 115<br>[src/components/admin/AdminUsersTab.tsx](../src/components/admin/AdminUsersTab.tsx#L499) · 499<br>[src/components/billing/ConsentChecklist.tsx](../src/components/billing/ConsentChecklist.tsx#L15) · 15<br>[src/components/organization/McpAccess.tsx](../src/components/organization/McpAccess.tsx#L38) · 38<br>[src/components/support/SupportDesk.tsx](../src/components/support/SupportDesk.tsx#L460) · 460<br>[src/components/support/SupportView.tsx](../src/components/support/SupportView.tsx#L413) · 413<br>[src/pages/AuthPage.classic.tsx](../src/pages/AuthPage.classic.tsx#L436) · 436, 445<br>[src/pages/AuthPage.tsx](../src/pages/AuthPage.tsx#L468) · 468, 480<br>[src/screens/Builder.tsx](../src/screens/Builder.tsx#L122) · 122, 812<br>[src/screens/StudyPage.tsx](../src/screens/StudyPage.tsx#L350) · 350, 363<br>[src/shared/ui/form-builder/ChoiceFieldInputs.tsx](../src/shared/ui/form-builder/ChoiceFieldInputs.tsx#L237) · 237<br>[src/shared/ui/form-builder/FieldRenderer.tsx](../src/shared/ui/form-builder/FieldRenderer.tsx#L63) · 63<br>[src/shared/ui/survey/AiConsentPopover.tsx](../src/shared/ui/survey/AiConsentPopover.tsx#L37) · 37<br>[src/shared/ui/survey/MethodologyPickerModal.tsx](../src/shared/ui/survey/MethodologyPickerModal.tsx#L68) · 68 |
| `Checkbox.Group` | 1 | [src/components/support/SupportDesk.tsx](../src/components/support/SupportDesk.tsx#L69) · 69 |
| `Radio` | 19 | [src/components/admin/GrantPlanModal.tsx](../src/components/admin/GrantPlanModal.tsx#L76) · 76, 85, 86<br>[src/components/billing/CheckoutModal.tsx](../src/components/billing/CheckoutModal.tsx#L139) · 139, 143, 147<br>[src/components/billing/PlanRequestModal.tsx](../src/components/billing/PlanRequestModal.tsx#L93) · 93, 96, 99<br>[src/components/onboarding/OnboardingGate.tsx](../src/components/onboarding/OnboardingGate.tsx#L123) · 123<br>[src/shared/ui/form-builder/ChoiceFieldInputs.tsx](../src/shared/ui/form-builder/ChoiceFieldInputs.tsx#L164) · 164<br>[src/shared/ui/form-builder/FieldPreview.tsx](../src/shared/ui/form-builder/FieldPreview.tsx#L83) · 83, 84<br>[src/shared/ui/form-builder/FieldRenderer.tsx](../src/shared/ui/form-builder/FieldRenderer.tsx#L52) · 52, 84, 85<br>[src/shared/ui/form-builder/FormPreviewModal.tsx](../src/shared/ui/form-builder/FormPreviewModal.tsx#L173) · 173<br>[src/shared/ui/survey/CreateSurveyModal.tsx](../src/shared/ui/survey/CreateSurveyModal.tsx#L101) · 101, 115 |
| `Radio.Group` | 11 | [src/components/admin/GrantPlanModal.tsx](../src/components/admin/GrantPlanModal.tsx#L73) · 73, 84<br>[src/components/billing/CheckoutModal.tsx](../src/components/billing/CheckoutModal.tsx#L134) · 134<br>[src/components/billing/PlanRequestModal.tsx](../src/components/billing/PlanRequestModal.tsx#L92) · 92<br>[src/components/onboarding/OnboardingGate.tsx](../src/components/onboarding/OnboardingGate.tsx#L121) · 121<br>[src/shared/formily/schemaMapper.ts](../src/shared/formily/schemaMapper.ts#L167) · 167<br>[src/shared/ui/form-builder/FieldPreview.tsx](../src/shared/ui/form-builder/FieldPreview.tsx#L82) · 82<br>[src/shared/ui/form-builder/FieldRenderer.tsx](../src/shared/ui/form-builder/FieldRenderer.tsx#L45) · 45, 83<br>[src/shared/ui/form-builder/RatingInput.tsx](../src/shared/ui/form-builder/RatingInput.tsx#L111) · 111<br>[src/shared/ui/survey/CreateSurveyModal.tsx](../src/shared/ui/survey/CreateSurveyModal.tsx#L96) · 96 |
| `Radio.Button` | 1 | [src/shared/ui/form-builder/RatingInput.tsx](../src/shared/ui/form-builder/RatingInput.tsx#L123) · 123 |
| `Switch` | 18 | [src/components/admin/AdminUserDrawer.tsx](../src/components/admin/AdminUserDrawer.tsx#L523) · 523, 527, 539, 572<br>[src/components/admin/AdminUserSurveys.tsx](../src/components/admin/AdminUserSurveys.tsx#L89) · 89<br>[src/components/organization/JoinLinkModal.tsx](../src/components/organization/JoinLinkModal.tsx#L83) · 83<br>[src/components/organization/OrganizationSettingsSection.tsx](../src/components/organization/OrganizationSettingsSection.tsx#L249) · 249<br>[src/pages/SurveyViewPage.classic.tsx](../src/pages/SurveyViewPage.classic.tsx#L342) · 342<br>[src/pages/SurveyViewPage.tsx](../src/pages/SurveyViewPage.tsx#L592) · 592<br>[src/shared/ui/form-builder/FieldBlock.tsx](../src/shared/ui/form-builder/FieldBlock.tsx#L56) · 56<br>[src/shared/ui/form-builder/FieldOptionsEditor.tsx](../src/shared/ui/form-builder/FieldOptionsEditor.tsx#L59) · 59<br>[src/shared/ui/form-builder/FieldTypeSettings.tsx](../src/shared/ui/form-builder/FieldTypeSettings.tsx#L51) · 51, 91, 97, 164, 170, 209<br>[src/shared/ui/form-builder/PageLogicBar.tsx](../src/shared/ui/form-builder/PageLogicBar.tsx#L70) · 70 |
| `Rate` | 3 | [src/shared/ui/form-builder/FieldPreview.tsx](../src/shared/ui/form-builder/FieldPreview.tsx#L198) · 198<br>[src/shared/ui/form-builder/FieldRenderer.tsx](../src/shared/ui/form-builder/FieldRenderer.tsx#L231) · 231<br>[src/shared/ui/form-builder/RatingInput.tsx](../src/shared/ui/form-builder/RatingInput.tsx#L81) · 81 |
| `Slider` | 4 | [src/screens/Builder.tsx](../src/screens/Builder.tsx#L506) · 506<br>[src/shared/ui/form-builder/FieldPreview.tsx](../src/shared/ui/form-builder/FieldPreview.tsx#L199) · 199<br>[src/shared/ui/form-builder/FieldRenderer.tsx](../src/shared/ui/form-builder/FieldRenderer.tsx#L232) · 232<br>[src/shared/ui/form-builder/RatingInput.tsx](../src/shared/ui/form-builder/RatingInput.tsx#L92) · 92 |

### Даты и время

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `DatePicker` | 5 | [src/components/support/AuditFilters.tsx](../src/components/support/AuditFilters.tsx#L57) · 57<br>[src/components/ui/pickers.tsx](../src/components/ui/pickers.tsx#L12) · 12, 14<br>[src/shared/formily/schemaMapper.ts](../src/shared/formily/schemaMapper.ts#L174) · 174, 196 |
| `DatePicker.RangePicker` | 1 | [src/components/ui/pickers.tsx](../src/components/ui/pickers.tsx#L38) · 38 |
| `TimePicker` | 3 | [src/components/ui/pickers.tsx](../src/components/ui/pickers.tsx#L24) · 24, 26<br>[src/shared/formily/schemaMapper.ts](../src/shared/formily/schemaMapper.ts#L185) · 185 |

### Формы

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `Form` | 24 | [src/components/admin/AdminRequestsTab.tsx](../src/components/admin/AdminRequestsTab.tsx#L269) · 269, 303<br>[src/components/admin/GrantPlanModal.tsx](../src/components/admin/GrantPlanModal.tsx#L59) · 59<br>[src/components/billing/PlanRequestModal.tsx](../src/components/billing/PlanRequestModal.tsx#L90) · 90<br>[src/components/layout/CreateOrganizationModal.tsx](../src/components/layout/CreateOrganizationModal.tsx#L139) · 139<br>[src/components/onboarding/OnboardingGate.tsx](../src/components/onboarding/OnboardingGate.tsx#L101) · 101<br>[src/components/organization/InviteMemberModal.tsx](../src/components/organization/InviteMemberModal.tsx#L227) · 227<br>[src/components/organization/JoinRequestsTable.tsx](../src/components/organization/JoinRequestsTable.tsx#L174) · 174<br>[src/components/organization/OrganizationSettingsSection.tsx](../src/components/organization/OrganizationSettingsSection.tsx#L199) · 199<br>[src/components/support/Refund.tsx](../src/components/support/Refund.tsx#L138) · 138<br>[src/pages/ActivateAccountPage.tsx](../src/pages/ActivateAccountPage.tsx#L139) · 139<br>[src/pages/AuthPage.classic.tsx](../src/pages/AuthPage.classic.tsx#L316) · 316, 387, 413<br>[src/pages/AuthPage.tsx](../src/pages/AuthPage.tsx#L378) · 378, 442, 519<br>[src/pages/JoinOrganizationPage.tsx](../src/pages/JoinOrganizationPage.tsx#L187) · 187<br>[src/pages/ProfilePage.tsx](../src/pages/ProfilePage.tsx#L194) · 194, 271, 343<br>[src/pages/ResetPasswordPage.tsx](../src/pages/ResetPasswordPage.tsx#L111) · 111<br>[src/shared/formily/FormilyFormRenderer.tsx](../src/shared/formily/FormilyFormRenderer.tsx#L21) · 21<br>[src/shared/ui/survey/ProjectFormModal.tsx](../src/shared/ui/survey/ProjectFormModal.tsx#L103) · 103 |
| `Form.Item` | 75 | [src/components/admin/AdminRequestsTab.tsx](../src/components/admin/AdminRequestsTab.tsx#L270) · 270, 278, 304<br>[src/components/admin/GrantPlanModal.tsx](../src/components/admin/GrantPlanModal.tsx#L60) · 60, 70, 83, 89<br>[src/components/billing/PlanRequestModal.tsx](../src/components/billing/PlanRequestModal.tsx#L91) · 91, 107, 119<br>[src/components/layout/CreateOrganizationModal.tsx](../src/components/layout/CreateOrganizationModal.tsx#L145) · 145, 148<br>[src/components/onboarding/OnboardingGate.tsx](../src/components/onboarding/OnboardingGate.tsx#L116) · 116, 130<br>[src/components/organization/InviteMemberModal.tsx](../src/components/organization/InviteMemberModal.tsx#L239) · 239, 280, 283, 286, 290, 295, 324, 327<br>[src/components/organization/JoinRequestsTable.tsx](../src/components/organization/JoinRequestsTable.tsx#L175) · 175, 178, 181<br>[src/components/organization/OrganizationSettingsSection.tsx](../src/components/organization/OrganizationSettingsSection.tsx#L207) · 207, 210<br>[src/components/support/Refund.tsx](../src/components/support/Refund.tsx#L146) · 146, 153, 157, 161, 168<br>[src/pages/ActivateAccountPage.tsx](../src/pages/ActivateAccountPage.tsx#L148) · 148, 151, 155, 158, 161, 164<br>[src/pages/AuthPage.classic.tsx](../src/pages/AuthPage.classic.tsx#L318) · 318, 334, 388, 414, 418, 421, 426, 429<br>[src/pages/AuthPage.tsx](../src/pages/AuthPage.tsx#L380) · 380, 396, 443, 521, 527, 530, 534, 537<br>[src/pages/JoinOrganizationPage.tsx](../src/pages/JoinOrganizationPage.tsx#L198) · 198, 201, 205, 209, 212, 217, 220, 240, 243, 246<br>[src/pages/ProfilePage.tsx](../src/pages/ProfilePage.tsx#L206) · 206, 209, 278, 286, 289, 349<br>[src/pages/ResetPasswordPage.tsx](../src/pages/ResetPasswordPage.tsx#L118) · 118, 121<br>[src/shared/ui/survey/ProjectFormModal.tsx](../src/shared/ui/survey/ProjectFormModal.tsx#L104) · 104, 123, 133 |
| `FormItem` | 2 | [src/shared/formily/schemaMapper.ts](../src/shared/formily/schemaMapper.ts#L35) · 35, 249 |

### Таблицы

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `Table` | 17 | [src/components/admin/AdminRequestsTab.tsx](../src/components/admin/AdminRequestsTab.tsx#L223) · 223<br>[src/components/admin/AdminUserDrawer.tsx](../src/components/admin/AdminUserDrawer.tsx#L644) · 644, 665<br>[src/components/admin/AdminUsersTab.tsx](../src/components/admin/AdminUsersTab.tsx#L556) · 556<br>[src/components/billing/PaymentHistory.tsx](../src/components/billing/PaymentHistory.tsx#L79) · 79<br>[src/components/billing/TeamPlansPanel.tsx](../src/components/billing/TeamPlansPanel.tsx#L176) · 176, 317<br>[src/components/organization/JoinRequestsTable.tsx](../src/components/organization/JoinRequestsTable.tsx#L150) · 150<br>[src/pages/ParticipantsPage.tsx](../src/pages/ParticipantsPage.tsx#L663) · 663, 730<br>[src/pages/PlansPage.tsx](../src/pages/PlansPage.tsx#L220) · 220<br>[src/shared/ui/survey/CrosstabView.tsx](../src/shared/ui/survey/CrosstabView.tsx#L47) · 47, 111<br>[src/shared/ui/survey/SurveyQuantTab.tsx](../src/shared/ui/survey/SurveyQuantTab.tsx#L69) · 69, 117, 278<br>[src/shared/ui/survey/SurveyResponsesTab.tsx](../src/shared/ui/survey/SurveyResponsesTab.tsx#L310) · 310 |
| `Table.Summary` | 1 | [src/pages/ParticipantsPage.tsx](../src/pages/ParticipantsPage.tsx#L677) · 677 |
| `Table.Summary.Row` | 2 | [src/pages/ParticipantsPage.tsx](../src/pages/ParticipantsPage.tsx#L679) · 679, 702 |
| `Table.Summary.Cell` | 2 | [src/pages/ParticipantsPage.tsx](../src/pages/ParticipantsPage.tsx#L680) · 680, 703 |

### Окна и панели

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `Modal` | 3 | [src/pages/SurveyViewPage.classic.tsx](../src/pages/SurveyViewPage.classic.tsx#L543) · 543, 579<br>[src/shared/ui/LegacyModal.tsx](../src/shared/ui/LegacyModal.tsx#L95) · 95 |
| `Drawer` | 3 | [src/components/ui/drawer.tsx](../src/components/ui/drawer.tsx#L15) · 15<br>[src/screens/Builder.tsx](../src/screens/Builder.tsx#L451) · 451<br>[src/shared/ui/LegacyModal.tsx](../src/shared/ui/LegacyModal.tsx#L58) · 58 |

### Загрузка файлов

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `Upload` | 1 | [src/components/profile/ProfileAvatarCard.tsx](../src/components/profile/ProfileAvatarCard.tsx#L86) · 86 |
| `Upload.Dragger` | 4 | [src/shared/formily/components/FormilyFileUpload.tsx](../src/shared/formily/components/FormilyFileUpload.tsx#L33) · 33<br>[src/shared/ui/form-builder/FieldPreview.tsx](../src/shared/ui/form-builder/FieldPreview.tsx#L170) · 170<br>[src/shared/ui/form-builder/FieldRenderer.tsx](../src/shared/ui/form-builder/FieldRenderer.tsx#L193) · 193<br>[src/shared/ui/form-builder/FormPreviewModal.tsx](../src/shared/ui/form-builder/FormPreviewModal.tsx#L87) · 87 |

### Навигация и обучение

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `Anchor` | 1 | [src/pages/LegalPage.tsx](../src/pages/LegalPage.tsx#L64) · 64 |
| `Breadcrumb` | 2 | [src/components/layout/AppBreadcrumbTrail.tsx](../src/components/layout/AppBreadcrumbTrail.tsx#L10) · 10<br>[src/components/legal/PublicLegalLayout.tsx](../src/components/legal/PublicLegalLayout.tsx#L64) · 64 |
| `Steps` | 2 | [src/components/layout/CreateOrganizationModal.tsx](../src/components/layout/CreateOrganizationModal.tsx#L130) · 130<br>[src/shared/ui/form-fill/FormFillWizardLayout.tsx](../src/shared/ui/form-fill/FormFillWizardLayout.tsx#L56) · 56 |
| `Tour` | 1 | [src/components/tour/TourRunner.tsx](../src/components/tour/TourRunner.tsx#L110) · 110 |

### Контент и состояния

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `Result` | 12 | [src/components/layout/WorkspaceUnavailableState.tsx](../src/components/layout/WorkspaceUnavailableState.tsx#L32) · 32<br>[src/pages/CreateSurveyPage.classic.tsx](../src/pages/CreateSurveyPage.classic.tsx#L83) · 83<br>[src/pages/CreateSurveyPage.tsx](../src/pages/CreateSurveyPage.tsx#L100) · 100<br>[src/pages/DemoDraftPage.tsx](../src/pages/DemoDraftPage.tsx#L73) · 73<br>[src/pages/JoinOrganizationPage.tsx](../src/pages/JoinOrganizationPage.tsx#L130) · 130, 147, 156<br>[src/pages/ProjectSurveysPage.tsx](../src/pages/ProjectSurveysPage.tsx#L199) · 199<br>[src/pages/PublicSurveyPage.tsx](../src/pages/PublicSurveyPage.tsx#L226) · 226, 276, 287<br>[src/pages/SurveyResourcePage.tsx](../src/pages/SurveyResourcePage.tsx#L9) · 9 |
| `Empty` | 12 | [src/components/support/SupportDesk.tsx](../src/components/support/SupportDesk.tsx#L161) · 161<br>[src/pages/ProjectSurveysPage.tsx](../src/pages/ProjectSurveysPage.tsx#L261) · 261<br>[src/pages/SurveyProjectsPage.tsx](../src/pages/SurveyProjectsPage.tsx#L52) · 52<br>[src/pages/SurveyViewPage.classic.tsx](../src/pages/SurveyViewPage.classic.tsx#L389) · 389<br>[src/pages/SurveysPage.classic.tsx](../src/pages/SurveysPage.classic.tsx#L153) · 153, 260<br>[src/pages/SurveysPage.tsx](../src/pages/SurveysPage.tsx#L155) · 155, 256<br>[src/shared/ui/survey/SurveyFormTab.tsx](../src/shared/ui/survey/SurveyFormTab.tsx#L195) · 195<br>[src/shared/ui/survey/SurveyOverviewTab.tsx](../src/shared/ui/survey/SurveyOverviewTab.tsx#L88) · 88<br>[src/shared/ui/survey/SurveyResponsesTab.tsx](../src/shared/ui/survey/SurveyResponsesTab.tsx#L303) · 303, 346 |
| `Collapse` | 2 | [src/components/admin/AdminDiagnostics.tsx](../src/components/admin/AdminDiagnostics.tsx#L151) · 151<br>[src/components/billing/TeamPlansPanel.tsx](../src/components/billing/TeamPlansPanel.tsx#L147) · 147 |
| `Descriptions` | 3 | [src/components/admin/AdminUserDrawer.tsx](../src/components/admin/AdminUserDrawer.tsx#L365) · 365, 373, 469 |
| `Progress` | 6 | [src/components/admin/AdminUserDrawer.tsx](../src/components/admin/AdminUserDrawer.tsx#L96) · 96<br>[src/components/billing/UsageBar.tsx](../src/components/billing/UsageBar.tsx#L26) · 26<br>[src/components/organization/OrganizationSettingsSection.tsx](../src/components/organization/OrganizationSettingsSection.tsx#L249) · 249<br>[src/components/organization/TeamQuotaSummary.tsx](../src/components/organization/TeamQuotaSummary.tsx#L86) · 86, 106, 134 |
| `Statistic` | 7 | [src/shared/ui/survey/MetricCard.tsx](../src/shared/ui/survey/MetricCard.tsx#L9) · 9<br>[src/shared/ui/survey/SurveyOverviewTab.tsx](../src/shared/ui/survey/SurveyOverviewTab.tsx#L33) · 33, 36, 51, 58, 65, 72 |
| `QRCode` | 2 | [src/shared/ui/survey/ShareSurveyModal.tsx](../src/shared/ui/survey/ShareSurveyModal.tsx#L157) · 157, 163 |

### Оформление

| Компонент | Мест | Файлы и строки |
| --- | ---: | --- |
| `ConfigProvider` | 2 | [src/shared/context/theme.context.tsx](../src/shared/context/theme.context.tsx#L256) · 256, 264 |
