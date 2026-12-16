# Storybook СВОДа

```sh
npm ci
npm run storybook
```

Откройте [каталог компонентов](http://127.0.0.1:6006/?path=/story/svod-catalog--components). Поиск работает по имени React-экспорта и пути к исходнику. В каталоге представлены базовые компоненты и состояния в функциональных разделах **Actions**, **Form**, **Iconography**, **Images**, **Information**, **Layout**, **Navigation** и **Overlays**. Части составных контролов можно проверять внутри общей истории.

Истории используют компоненты приложения, реальные CSS и тему. Светлую и тёмную темы компонентов переключает меню **Theme** над Canvas. Интерфейс Storybook и страницы Docs используют светлую тему на токенах СВОДа.

Цветовые коллекции Figma **Core** и **Primitives · v2** записаны в `src/figma-color-tokens.css` под их веб-именами. При обновлении палитры переносите базовые значения, ссылки и проценты прозрачности из Figma. `src/brand-tokens.css` связывает эти переменные с ролями в приложении и Storybook.

### Нейтральные цвета DNS UI

[Сравнение кнопок и полей](http://127.0.0.1:6006/?path=/story/svod-catalog--control-colors) показывает одну группу на странице, в карточке и диалоге. Переключатель Theme меняет тему всех трёх примеров.

В DNS компонент ссылается на роль из **Semantic/color**. Режим Light или Dark подставляет оттенок из Space gray, Umbra gray или Transparency. У одноимённых ролей могут различаться значения, поэтому для сверки нужна привязка конкретного слоя.

У [серой кнопки](https://www.figma.com/design/GXLbnnI1UhC0M7hPtR0XZz/UFO-DNSUI-Web-Library?node-id=18-125) в DNS фон `Background/Primary`, у [серого поля](https://www.figma.com/design/GXLbnnI1UhC0M7hPtR0XZz/UFO-DNSUI-Web-Library?node-id=20-448) — `Background/Primary-surface`. При переходе в Dark кнопка становится #1F2020, поле — #333333. У [Textarea](https://www.figma.com/design/GXLbnnI1UhC0M7hPtR0XZz/UFO-DNSUI-Web-Library?node-id=36742-730) есть ещё один вариант `Background/Input-gray-default` (#252525). В СВОДе для всех трёх выбран фон Input field. Непрозрачная заливка исключает влияние подложки.

| Элемент СВОДа | Роль DNS | CSS СВОДа | Light | Dark |
| --- | --- | --- | --- | --- |
| Страница | Background/Primary | `--app-bg` | #F7F7F7 | #1F2020 |
| Карточка, кнопка с контуром | Background/Secondary | `--app-surface` | #FFFFFF | #181717 |
| Диалог, белое поле, поле в фокусе | Background/Secondary-surface | `--app-surface-elevated`, `--app-input-bg` | #FFFFFF | #353535 |
| Filled, IconButton Filled, серые поля и поиск | Background/Primary-surface | `--control-gray` | #F7F7F7 | #333333 |
| Наведение на поле или Filled | Background/Neutral-light | `--control-gray-hover` | #EEEEEE | #434242 |
| Недоступное поле или Filled | Background/Disabled | `--app-field-disabled-bg` | #EAE8E8 | #434242 |
| Основной текст | Text/Primary | `--app-text` | #333333 | #FFFFFF |
| Подпись | Text/Secondary | `--app-text-secondary` | #4E4E4E | #EEEEEE |
| Подсказка в поле | Text/Tertiary | `--app-text-placeholder` | #7D7C7C | #A7A5A5 |
| Недоступный текст | Text/Disabled | `--app-text-disabled` | #BBBBBB | #696868 |
| Рамка | Stroke/Border | `--app-border` | #D2D1D1 | #4E4E4E |
| Разделитель | Stroke/Border-light | `--app-border-secondary` | #EEEEEE | #494848 |
| Рамка поля при наведении | Stroke/Border-hover | `--app-field-hover-border` | #A7A5A5 | #7D7C7C |
| Рамка ввода в фокусе | Stroke/Border-dark | `--app-field-focus-border` | #434242 | #696868 |
| [Ползунок](https://www.figma.com/design/GXLbnnI1UhC0M7hPtR0XZz/UFO-DNSUI-Web-Library?node-id=30740-1405) | Controls/Transparency-gray | `--app-scrollbar-thumb` | #00000026 | #FFFFFF3D |
| Ползунок при наведении | Controls/Hover-gray | `--app-scrollbar-hover` | #EAE8E8 | #7D7C7C |

В светлой теме фон страницы и серых элементов совпадает. Их края обозначает граница Stroke/Border-light шириной 1 px. При наведении на Filled применяется роль наведения поля. При нажатии к ней добавляется 6 % нейтрального цвета темы. Это поведение СВОДа. В DNS у серой кнопки основной слой заливки остаётся Primary во всех трёх состояниях. Акцентные кнопки, ссылки и статусы сохраняют палитру СВОДа. Значения для алгоритма Ant Design синхронизируются в `src/shared/context/theme.context.tsx`.

Кнопки действий во всём сервисе используют `AppButton` (совместимые с Ant Design свойства) или базовый `Button`. Тип и размер задавайте свойствами компонента, не локальными цветами, высотой и радиусом. Кнопки ИИ используют `AiButton` из **Actions → AiButton**: блик включён в компонент, останавливается при `prefers-reduced-motion` и скрывается при загрузке, недоступности и открытой панели. Вкладки, переключатели, карточки выбора и ручки шторок остаются самостоятельными составными контролами.

В Docs матрица показывает размеры, варианты и состояния компонента. Под ней расположены правила использования, спецификация, примеры в обеих темах и песочница с настройками. При изменении компонента обновляйте описание и матрицу в `storybook/component-docs/content.ts`. Примеры с открытыми меню и диалогами используют отдельные превью, чтобы фокус и тема каждого примера применялись в его области.

## Размеры компонентов

Шкала опирается на DNS Design System. Базовый шаг отступов — 4 px. Между подписью и полем используем 4 px, между иконкой и текстом — 4 или 8 px, между полями формы — 16 px.

Эталон для полей и сегментов — кнопка того же размера. [Сравнить элементы рядом](http://127.0.0.1:6006/?path=/story/svod-catalog--control-sizes).

| Figma | AppButton, поля и Tabs | Button | Высота | Радиус | Отступ с каждой стороны | До иконки |
|---|---|---|---:|---:|---:|---:|
| S | `small` | `sm` | 36 px | 8 px | 12 px | 4 px |
| M | `middle` | `default` | 44 px | 12 px | 16 px | 8 px |
| L | `large` | `lg` | 64 px | 12 px | 20 px | 8 px |

У Select размер задаёт `SelectTrigger`. У `AutoGrowInput` с фоном высота из таблицы — минимум для одной строки. Заголовки и подписи полей в эту высоту не входят.

У сегментов высота и радиус относятся ко всей группе, боковые отступы — к каждой подписи. От края группы до подложки остаётся 4 px. Радиус подложки равен внешнему радиусу минус 4 px. Без явного размера `plate` использует M, `compact` — S. Подчёркнутые вкладки `line` сохраняют отдельное оформление. У диалогов радиус остаётся 16 px.

Общие классы размеров задают `src/shared/ui/fieldSize.ts` и `src/shadcn.css`. Числовые токены для компонентов Ant Design находятся в `src/shared/context/theme.context.tsx`. При изменении шкалы проверьте историю размеров в обеих темах. Её сценарий `play` измеряет высоту, радиус и отступы в браузере.

Размеры перенесены на сетку СВОДа с шагом 4 px. Оранжевый акцент используется на главной, контрастный — для входа. Примеры обоих акцентов есть на странице **Actions → Button**. [DNS Button](https://dns-design-system.dns-shop.ru/?path=/docs/actions-button--docs) · [DNS CustomInput](https://dns-design-system.dns-shop.ru/?path=/docs/form-custominput--docs) · [DNS Modal](https://dns-design-system.dns-shop.ru/?path=/docs/overlays-modal--docs)

В библиотеке Figma у каждого семейства из каталога своя страница с вариантами, спецификацией и ссылкой на Storybook. Цвета, размеры и типографика подключены из отдельной библиотеки. [Компоненты](https://www.figma.com/design/ahJF58VQ2KGwDC0vyB6cOm/SVOD-Components) · [Токены](https://www.figma.com/design/DlSx1pXD8uHgBEFvZjcUrs/SVOD-Tokens)

## От макета к исходнику

В [таблице Figma ↔ React](http://127.0.0.1:6006/?path=/story/svod-catalog--figma-map) ищите узел по ссылке, ID, названию, React-экспорту или пути. При переносе из Figma проверьте файл и ID узла, затем откройте пример состояния. В обратном направлении найдите экспорт и выберите узел нужной истории. Страницы спецификаций и примеры экранов служат для сверки. Для вставки в макет используйте экземпляр компонента библиотеки.

В `storybook-static/svod-catalog.json` массив `mappings` содержит по строке на связь. Поля `url`, `nodeId`, `storyId`, `component`, `source` и `usage` описывают узел, историю, основной экспорт, исходник или пакет и применение. ID узла уникален только внутри файла. Один узел может встречаться в нескольких историях.

[Таблица в Figma](https://www.figma.com/design/ahJF58VQ2KGwDC0vyB6cOm/Components?node-id=156-25) ведёт к мастерам и историям. В Storybook включите «Варианты» и введите, например, `Select Gray large Open`. Вставленная ссылка на вариант включает этот режим автоматически. Для экземпляра в другом файле сначала найдите основной компонент через Go to main component.

Для переноса из макета найдите набор по `componentSetKey` либо по файлу и `nodeId`, затем выберите запись в `variants` по ID варианта или его `properties`. Передавайте `props` компоненту `propsTarget`, если он указан, иначе основному экспорту. У Select размер и фон принадлежат SelectTrigger. `args` служат только для примера Storybook. Текст, обработчики, значения полей и содержимое слотов берите из макета и логики экрана. Наведение и фокус проверяйте мышью и клавиатурой.

Для переноса из кода найдите компонент по экспорту и исходнику, сопоставьте свойства с `props`, затем уточните состояние через `properties`. Вставьте экземпляр найденного варианта. Разные состояния могут иметь одинаковые свойства React. Список `storybook/figmaVariants.ts` фиксирует опубликованные и локальные ID на момент сверки. При добавлении или удалении варианта обновляйте строки соответствующего набора в порядке его `props` и пересобирайте каталог.

1. Откройте нужную историю через каталог.
2. Откройте вкладку Designs, чтобы посмотреть страницу в [библиотеке компонентов СВОДа в Figma](https://www.figma.com/design/ahJF58VQ2KGwDC0vyB6cOm/SVOD-Components).
3. Найдите исходник в каталоге или в `storybook-static/svod-catalog.json`. Файл содержит имена и пути компонентов, ID историй и адреса подтверждённых узлов Figma.
4. При изменении компонента обновите его примеры. При добавлении нового примера укажите исходник в `example()` или `parameters.sourceFiles`, задайте стабильный `meta.id` и проверьте состояния в Storybook.

Карта `storybook/figma.ts` связывает стабильные ID историй со страницами компонентов. Передайте ID истории в `figmaDesignsFor()` через `parameters.design`. В шапке каждой страницы Figma есть ссылка на документацию компонента в локальном Storybook. Для нового компонента добавьте файл в `storybook/components/`, задайте английский путь `Category/Component`, `tags: ['autodocs']`, описание и рабочий пример. Каталог и сборка автоматически подхватят файл. Прежние ссылки на объединённые истории перенаправляются через `.storybook/legacy-stories.json`.

В `storybook/componentMap.ts` укажите React-экспорт и свойства для стабильного ID семейства. Уточняйте связь по ID истории или узла, если один пример содержит разные компоненты. Сборка проверяет однозначность локального экспорта среди исходников истории. Для внешних компонентов задайте пакет явно. Таблица работает локально. Публикация нативных связей в Dev Mode выполняется отдельно через [Code Connect](https://developers.figma.com/docs/code-connect/).

## Сборка

```sh
npm run check:storybook
```

Команда проверяет TypeScript, собирает статический Storybook в `storybook-static/` и создаёт `svod-catalog.json` и локальную таблицу `svod-mapping.md`. Сборка проверяет, что ссылки на истории и исходники разрешаются. При публикации используйте весь каталог `storybook-static/` вместе с `index.json` и `svod-catalog.json`. Для общих ссылок в Figma используйте адрес опубликованной сборки.
