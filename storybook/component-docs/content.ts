import { buttonTypes } from '@/components/ui/button';

export type SampleArgs = Record<string, string | number | boolean>;
type VisualState = 'hover' | 'focus' | 'pressed';

export type Example = {
  label: string;
  args?: SampleArgs;
  state?: VisualState;
  frameHeight?: number;
  story?: string;
};

type Matrix = { title?: string; rows: Example[]; columns?: Example[] };
type ComponentDoc = {
  usage: string[];
  specs: [string, string][];
  matrices: Matrix[];
  theme?: Example;
};

const example = (label: string, args?: SampleArgs): Example => ({ label, args });
const visual = (label: string, state: VisualState): Example => ({ label, state });
const frame = (label: string, args: SampleArgs, frameHeight: number): Example => ({ label, args, frameHeight });
const normal = example('Обычное');
const fieldBackgrounds = [
  example('White · Белый фон', { background: 'white' }),
  example('Gray · Серый фон', { background: 'gray' }),
];
const disabled = example('Недоступно', { disabled: true });
const hover = visual('Наведение', 'hover');
const focus = visual('Фокус', 'focus');
const pressed = visual('Нажатие', 'pressed');

const actionStates = [
  normal, hover, focus, pressed,
  example('Недоступно', { state: 'disabled' }),
  example('Загрузка', { state: 'loading' }),
];
const buttonSizes = [
  example('S · 36 px', { size: 'small' }),
  example('M · 44 px', { size: 'middle' }),
  example('L · 64 px', { size: 'large' }),
];
const buttonExamples = buttonTypes.map(type => example(type[0].toUpperCase() + type.slice(1), { type }));
const buttonMatrices: Matrix[] = buttonExamples.map((type) => ({
  title: type.label,
  rows: actionStates,
  columns: buttonSizes.map((size) => ({
    label: size.label,
    args: { ...size.args, ...type.args },
  })),
}));
const iconButtonSizes = [
  example('XS · 24 px', { size: 'xs' }),
  example('Compact · 28 px', { size: 'compact' }),
  example('S · 36 px', { size: 'sm' }),
  example('M · 44 px', { size: 'md' }),
  example('L · 64 px', { size: 'lg' }),
];
const researchStatuses = [
  example('Открыт', { status: 'open' }),
  example('Черновик', { status: 'draft' }),
  example('Закрыт', { status: 'closed' }),
  example('В архиве', { status: 'archived' }),
];
const fieldStates: [string, string][] = [
  ['Gray', 'Общий фон с Secondary и тонкая граница для отделения от страницы'],
  ['Наведение', 'Фон как у Secondary при наведении'],
  ['Фокус', 'Фон белого варианта и сплошной контур 1 px'],
];
const controlSpecs: [string, string][] = [
  ['Высота S / M / L', '36 / 44 / 64 px'], ['Скругление S / M / L', '8 / 12 / 12 px'],
  ['Отступы слева и справа', '12 / 16 / 20 px'], ['Зазор до иконки', '4 / 8 / 8 px'],
];
const sizeMatrix = { title: 'Размеры', rows: buttonSizes };
const inputSpecs: [string, string][] = [controlSpecs[0], controlSpecs[1], ['Отступы слева и справа', '12 / 12 / 16 px'], controlSpecs[3]];
const pickerMatrices: Matrix[] = [sizeMatrix, {
  columns: fieldBackgrounds,
  rows: [normal, hover, focus, example('Заполнено', { filled: true }), example('Ошибка', { status: 'error' }), disabled],
}];
const choiceSizes = { title: 'Размеры', rows: [
  example('M · 16 px', { size: 'middle' }), example('L · 24 px', { size: 'large' }),
] };
const fieldSpecs: [string, string][] = [...inputSpecs, ['Отступ до подписи', '4 px'], ...fieldStates];
const tabsStyles = [example('С подложкой', { presentation: 'plate' }), example('С линией', { presentation: 'line' })];
const navStates = (first: string, second: string) => [
  example('Первая вкладка', { selected: first }), example('Вторая вкладка', { selected: second }), hover, focus,
];

export const componentDocs: Record<string, ComponentDoc> = {
  'information-mcpaccess': {
    usage: ['По умолчанию подключается аккаунт с правами чтения. Запись включается отдельно и сбрасывается при смене области доступа.'],
    specs: [['Все команды', 'Текущие и будущие команды аккаунта'], ['Одна команда', 'Только выбранная команда']],
    matrices: [{ rows: [frame('Аккаунт', {}, 300), frame('Наблюдатель', { readerOnly: true }, 240)] }],
  },
  'information-mcpsetupguide': {
    usage: ['Для Codex и Cursor отправьте готовое сообщение в чат и подтвердите доступ в СВОДе.', 'JSON подходит приложениям с mcpServers и OAuth. Для существующего списка копируйте только запись СВОДа.'],
    specs: [['Адрес', 'Из настроек текущего сервера'], ['Доступ', 'Весь аккаунт или одна команда']],
    matrices: [{ rows: [frame('Codex', { initialTab: 'Codex' }, 360), frame('Cursor', { initialTab: 'Cursor' }, 360), frame('Конфигурация MCP', { initialTab: 'JSON' }, 520)] }],
  },
  'form-toolpanel': {
    usage: ['Заголовок и поиск остаются на месте во время прокрутки списка. Ползунок показывается при переполнении и выровнен по правому краю поля поиска.'],
    specs: [['Отступ между группами', '32 px'], ['Ширина ползунка', '4 px']],
    matrices: [{
      rows: [frame('Compact', { isCompact: true }, 380), frame('Wide', { isCompact: false }, 380)],
      columns: [
        example('White · Белый фон поиска', { searchBackground: 'white' }),
        example('Gray · Серый фон поиска', { searchBackground: 'gray' }),
      ],
    }],
    theme: frame('Поля формы', {}, 380),
  },
  'actions-aibutton': {
    usage: [
      'Используйте для открытия ИИ-помощника, конструктора и запуска генерации. Размеры и клавиатурное управление совпадают с обычной кнопкой.',
      'Свечение движется по кромке с постоянной скоростью. У него светлый центр и плавно затухающие края. При открытой панели (aria-pressed), загрузке и недоступности свечение скрыто. Настройка уменьшения движения останавливает анимацию.',
      'У кнопки без текста обязательно задавайте aria-label. Загрузка блокирует повторное действие.',
    ],
    specs: [['Высота S / M / L', '36 / 44 / 64 px'], ['Скругление S / M / L', '8 / 12 / 12 px'], ['Ширина кромки', '1 px'], ['Оборот свечения', '3,2 с'], ['Уменьшение движения', 'Неподвижное свечение']],
    matrices: [{ rows: [normal, hover, focus, pressed, example('Активна', { 'aria-pressed': true }), disabled, example('Загрузка', { loading: true })], columns: buttonSizes }],
  },
  'actions-button': {
    usage: [
      'У Secondary нет рамки. Фон совпадает с серыми полями в обычном состоянии и при блокировке.',
      'Основная кнопка запускает главное действие. Контрастный вариант используется для входа. Для отмены подходит кнопка с контуром, для удаления — деструктивная.',
      'Floating размещается поверх содержимого. Непрозрачный фон и тень отделяют кнопку от карточек.',
      'Tab переводит фокус на кнопку: кольцо #FC8507 толщиной 2 px с прозрачным отступом 2 px. Enter и пробел запускают действие. При нажатии меняется фон, положение кнопки сохраняется.',
      'Загрузка блокирует повторное нажатие. Индикатор занимает слот иконки.',
    ],
    specs: [...controlSpecs, ['Начертание текста', 'Regular (400)']],
    matrices: [...buttonMatrices, { title: 'Слот иконки', rows: [
      example('Без иконки', { iconSlot: 'absent' }),
      example('Иконка слева', { iconSlot: 'present', iconPlacement: 'start' }),
      example('Иконка справа', { iconSlot: 'present', iconPlacement: 'end' }),
    ] }],
  },
  'actions-link': {
    usage: ['В тексте ссылки укажите, куда она ведёт. Например, «Открыть отчёт» или «Посмотреть результаты».'],
    specs: [['Size', 'S · M · L'], ['State', 'Default · Hover · Disabled'], ['Размер', 'По ширине и высоте текста'], ['Внутренние отступы', '0 px'], ['Default', 'Text/link'], ['Hover', 'Text/link/hover'], ['Disabled', 'Text/disabled']],
    matrices: [{
      rows: [normal, hover, example('Недоступно', { state: 'disabled' })],
      columns: buttonSizes.map(({ label, args }) => ({ label: label.split(' · ')[0], args })),
    }],
    theme: example('Ссылка', { children: 'Открыть отчёт' }),
  },
  'actions-iconbutton': {
    usage: [
      'Используйте без подписи, когда иконка однозначно обозначает действие. У каждой кнопки должно быть имя для скринридера через aria-label.',
      'В состоянии Disabled у Ghost прозрачный фон. У остальных типов фон задаёт Layers/disabled. Иконка использует Text/secondary с непрозрачностью 76%. При загрузке сохраняется фон выбранного типа.',
      'Для стрелок поверх карусели используйте круглую кнопку Floating. Показывайте стрелку только со стороны, куда можно прокрутить список.',
    ],
    specs: [['Размеры кнопки', '24 / 28 / 36 / 44 / 64 px'], ['Иконка в примерах', '12 / 16 / 16 / 16 / 20 px']],
    matrices: buttonExamples.map(({ label: type }) => ({
      title: type,
      rows: actionStates,
      columns: iconButtonSizes.map(({ label, args }) => ({ label, args: { ...args, variant: type.toLowerCase() } })),
    })),
    theme: example('Поиск', { size: 'md', variant: 'outline' }),
  },
  'layout-sidebarlimits': {
    usage: ['Полоса показывает долю расхода. В свёрнутой панели наведите курсор на кольцо, чтобы увидеть остаток в процентах, или нажмите, чтобы открыть карточку лимитов. Когда остаётся 20 % или меньше, индикатор становится красным.'],
    specs: [['Ширина', '240 px'], ['Фон', 'Цвет основного контента'], ['Скругление', '8 px'], ['Внутренние отступы', '12 px'], ['Высота индикатора', '4 px']],
    matrices: [{ rows: [
      example('Лимит не использован'), example('Израсходована половина', { usedPercent: 50 }),
      example('Мало токенов', { usedPercent: 90 }), example('Лимит исчерпан', { usedPercent: 100 }),
      example('Свёрнутая панель', { collapsed: true, usedPercent: 10 }), example('Мало токенов в свёрнутой панели', { collapsed: true, usedPercent: 90 }),
    ] }],
    theme: frame('Мало токенов', { usedPercent: 90 }, 150),
  },
  'layout-testtypepicker': {
    usage: [
      '«Опрос» открывает окно с вариантами создания и шаблонами. Escape закрывает предпросмотр шаблона, повторное нажатие возвращает фокус на «Опрос».',
      'На главной четыре кнопки размера S с интервалом 4 px. Наведите указатель на кнопку с замком или перейдите к ней клавишей Tab, чтобы прочитать подсказку. На странице «Новый тест» Tab пропускает недоступные карточки.',
    ],
    specs: [['Фон', 'Как у серой кнопки'], ['Фон иконки «Опрос»', 'Оранжевый с непрозрачностью 50 %'], ['Непрозрачность недоступных карточек', '50 %'], ['Отступ между карточками', '12 px'], ['Скругление', '8 px'], ['Внутренние отступы', '12 px']],
    matrices: [{ rows: [frame('Выбор типа теста', {}, 640)] }],
    theme: frame('Типы тестов', {}, 640),
  },
  'layout-researchrow': {
    usage: ['Нажатие на строку открывает тест. Tab выделяет всю строку, следующий Tab переводит фокус на кнопку меню. Кнопка появляется при наведении или фокусе и сдвигает аватар и статус влево. На сенсорных экранах меню доступно сразу.'],
    specs: [['Высота', '44 px'], ['Скругление', '8 px'], ['Отступы слева и справа', '20 / 4 px'], ['Меню действий', 'IconButton · Ghost · S']],
    matrices: [
      { title: 'Состояния', rows: [
        normal, example('Наведение', { state: 'hover' }), example('Нажатие', { state: 'pressed' }),
        example('Фокус строки', { state: 'focus' }), example('Фокус меню', { state: 'action-focus' }),
      ] },
      { title: 'Статусы', rows: researchStatuses },
    ],
  },
  'information-researchstatus': {
    usage: ['Показывайте статус рядом с аватаром автора. Если у теста есть ответы, их число можно вывести рядом со статусом.'],
    specs: [['Статус', 'Открыт · Черновик · Закрыт · В архиве']],
    matrices: [{ rows: researchStatuses }],
  },
  'form-input': {
    theme: example('Серое поле', { background: 'gray', placeholder: 'Имя' }),
    usage: ['Подпись остаётся видимой после ввода. Placeholder подсказывает формат. Сообщение об ошибке показывайте рядом с полем и передавайте aria-invalid.'],
    specs: [
      ...inputSpecs,
      ['Отступ до подписи', '4 px'], fieldStates[0], ['Наведение', 'White — Layer-02, Gray — Layer-03'], fieldStates[2],
    ],
    matrices: [sizeMatrix, { columns: fieldBackgrounds, rows: [normal, hover, focus, example('Заполнено', { defaultValue: 'anna@example.com' }), example('Ошибка', { 'aria-invalid': true, defaultValue: 'example' }), disabled] }],
  },
  'form-phoneinput': {
    usage: ['Используйте для российского номера. Маска подсказывает формат и сохраняется при вставке. Сообщение об ошибке размещайте рядом с полем.'],
    specs: [...inputSpecs, ['Маска', '+7 (___) ___-__-__'], ...fieldStates],
    matrices: [sizeMatrix, { columns: fieldBackgrounds, rows: [normal, hover, focus, example('Заполнено', { value: '+79000000000' }), example('Ошибка', { status: 'error' }), disabled] }],
  },
  'form-textarea': {
    usage: ['Используйте для развёрнутых ответов. Поле растёт по мере ввода. Для обязательного вопроса передавайте required.'],
    specs: [...fieldSpecs, ['Высота', 'Минимальная для одной строки. При fixedRows зависит от числа строк.']],
    matrices: [sizeMatrix, { columns: fieldBackgrounds, rows: [normal, hover, focus, example('Заполнено', { initialValue: 'Добавить быстрый поиск по проектам' }), example('Ошибка', { invalid: true }), disabled, example('Обязательный вопрос', { required: true, question: true })] }],
  },
  'form-select': {
    usage: ['Подходит для одного выбора из раскрывающегося списка. Показывайте placeholder до выбора и используйте disabled для недоступных пунктов.'],
    specs: [...inputSpecs, ['Раскрытый список', 'Отступ 4 px от поля, рамка 1 px, внутренний отступ 4 px'], ['Пункт списка', '36 px, внутренний отступ 8 px, оранжевая подсветка активного пункта'], ...fieldStates],
    matrices: [sizeMatrix, { rows: [normal, hover, focus, frame('Открыто', { initialOpen: true }, 240), example('Выбрано', { defaultValue: 'survey' }), disabled, example('Ошибка', { invalid: true })],
      columns: fieldBackgrounds }],
    theme: frame('Выбор проекта', { defaultValue: 'survey' }, 216),
  },
  'form-datepicker': {
    usage: ['Введите дату или выберите день в календаре.'],
    specs: [...fieldSpecs, ['Формат', 'ДД.ММ.ГГГГ']],
    matrices: pickerMatrices,
  },
  'form-timepicker': {
    usage: ['Введите часы и минуты или выберите их в списке.'],
    specs: [...fieldSpecs, ['Формат', 'ЧЧ:ММ']],
    matrices: pickerMatrices,
  },
  'form-daterangepicker': {
    usage: ['Выберите начало и конец периода в календаре. Каждую дату можно очистить отдельно.'],
    specs: [...inputSpecs, ['Формат даты', 'ДД.ММ.ГГГГ'], ...fieldStates],
    matrices: pickerMatrices,
  },
  'form-checkbox': {
    usage: ['Используйте для независимого выбора. Частичная отметка показывает состояние вложенных опций. Пробел меняет выбор, когда контрол в фокусе.'],
    specs: [['Размер M / L', '16 × 16 / 24 × 24 px'], ['Отступ до текста', '8 px'], ['Радиус M / L', '4 / 8 px'], ['Частичная отметка', 'indeterminate']],
    matrices: [choiceSizes, { rows: [normal, hover, focus, disabled], columns: [
      example('Не отмечен', { defaultChecked: false }), example('Отмечен', { defaultChecked: true }), example('Частичный выбор', { indeterminate: true }),
    ] }],
  },
  'form-radiobutton': {
    usage: ['Используйте для выбора одного из взаимоисключающих вариантов. Назовите группу и каждый вариант.'],
    specs: [['Диаметр M / L', '16 / 24 px'], ['Выбор в группе', 'Одно значение'], ['Состояние', 'Выбран, не выбран, недоступен']],
    matrices: [choiceSizes, { rows: [normal, hover, focus, disabled], columns: [
      example('Анонимно', { defaultValue: 'anon' }), example('С именем', { defaultValue: 'named' }),
    ] }],
  },
  'form-switch': {
    usage: ['Подходит для настройки, которая применяется сразу. Подпись называет настройку и остаётся одинаковой при переключении.'],
    specs: [['Размер S / M', '28 × 16 / 36 × 20 px'], ['Состояние', 'Включено или выключено'], ['Обязательное свойство', 'Доступное имя']],
    matrices: [{ title: 'Размеры', rows: [example('S · 16 px', { size: 'small' }), example('M · 20 px', { size: 'middle' })] }, { rows: [normal, hover, focus, disabled], columns: [example('Выключено', { defaultChecked: false }), example('Включено', { defaultChecked: true })] }],
  },
  'navigation-tabs': {
    usage: ['Переключайте разделы страницы, фильтры и период оплаты. Для короткого списка вариантов передайте options и доступное название группы.'],
    specs: [...controlSpecs, ['Активная вкладка', 'defaultValue или value'], ['По умолчанию', 'Plate — M, Compact — S'], ['Подложка внутри группы', 'Отступ 4 px, радиус 4 / 8 / 8 px'], ['Подложка', 'Перемещение и изменение ширины за 300 мс. При ограничении движения переключается сразу.']],
    matrices: [
      sizeMatrix,
      { rows: navStates('form', 'responses') },
      { title: 'Фильтр', rows: [example('Все', { selected: 'all' }), example('Активные', { selected: 'active' }), example('Недоступно', { selected: 'all', disabled: true })] },
      { title: 'Период оплаты', rows: [example('Месяц', { selected: 'month' }), example('Год', { selected: 'year' })] },
    ],
  },
  'navigation-apptabs': {
    usage: ['Используйте вкладки с подложкой или подчёркиванием для переключения контента. Недоступные разделы могут оставаться видимыми.'],
    specs: [...controlSpecs, ['Оформление', 'Размеры сегментов относятся к plate. У line есть только подчёркивание.'], ['Выбор', 'defaultActiveKey или activeKey']],
    matrices: [{ rows: navStates('overview', 'form'), columns: tabsStyles }],
  },
  'navigation-pagetabs': {
    usage: ['Используйте для переключения разделов страницы. Выбранной вкладкой управляет экран.'],
    specs: [...controlSpecs, ['Оформление', 'Размеры сегментов относятся к варианту с подложкой. Для линии задайте underlined.'], ['Выбор', 'value и onChange']],
    matrices: [{ rows: navStates('overview', 'form'), columns: tabsStyles }],
  },
  'navigation-pagination': {
    usage: ['Используйте для длинных списков. Активную страницу выделяйте контуром. Блокируйте переход назад или вперёд на соответствующей границе.'],
    specs: [['Навигация', 'Предыдущая, следующая, номер страницы'], ['Активная страница', 'aria-current="page"']],
    matrices: [{ rows: [example('Первая страница', { page: 1 }), example('Вторая страница', { page: 2 }), example('Последняя страница', { page: 8 }), hover, focus] }],
  },
  'components-layout': {
    usage: ['Используйте Default для переключения команды и Ghost для профиля. У компактной кнопки должно быть доступное имя.'],
    specs: [
      ['Высота', '36 px'], ['Компактная кнопка', '36 × 36 px'], ['Подпись', 'Inter Regular, 14/20 px'],
      ['Команда', 'Фон Layer-main, квадратный аватар 28 × 28 px со скруглением 4 px'],
      ['Профиль', 'Прозрачный фон, круглый аватар 24 × 24 px в области 28 × 28 px'],
      ['Наведение', 'Layer-main-hover'], ['Нажатие', 'Layer-main-pressed'],
      ['Открытое меню', 'Page с наложением Surface/transparency-hover (8%)'],
    ],
    matrices: [{ rows: [
      example('Команда'), example('Команда · компактно', { compact: true }),
      example('Профиль', { variant: 'ghost' }), example('Профиль · компактно', { variant: 'ghost', compact: true }),
    ] }],
  },
  'navigation-menu': {
    usage: ['Объединяйте связанные действия. Значки располагаются справа. Отделяйте опасные действия разделителем и выделяйте красным. Стрелки перемещают фокус, Escape закрывает меню. Меню открывается за 200 мс и закрывается за 160 мс. Системное уменьшение движения отключает анимацию.'],
    specs: [['Ширина по умолчанию', '240 px'], ['Скругление', '16 px'], ['Отступы меню', '6 px'], ['Отступы пункта', '8 px по вертикали, 12 px по горизонтали'], ['Значок', '16 × 16 px']],
    matrices: [{ rows: [
      example('Закрыто'), frame('Открыто', { initialOpen: true }, 216),
      frame('Пункт под курсором', { initialOpen: true, itemState: 'hover' }, 216),
      frame('Пункт в фокусе', { initialOpen: true, itemState: 'focus' }, 216),
      frame('Пункт недоступен', { initialOpen: true, disabledItem: true }, 216),
      frame('Деструктивный пункт', { initialOpen: true, destructive: true }, 216),
      { ...frame('Действия с тестом', { initialOpen: true }, 248), story: 'research' },
    ] }],
    theme: frame('Открытое меню', { initialOpen: true }, 216),
  },
  'information-tag': {
    usage: ['Используйте обычный тег для статуса и интерактивный тег для справки или действия. Цвет дополняет текстовое обозначение.'],
    specs: [['Высота', 'S — 20 px, M — 24 px, L — 32 px'], ['Скругление', '8 px'], ['Поведение', 'Текст или кнопка']],
    matrices: [
      { title: 'Цвета', rows: [
        example('Нейтральный', { label: 'Черновик', tone: 'neutral' }),
        example('Фирменный', { label: 'Самый популярный', tone: 'brand', size: 'md' }),
        example('Успех', { label: 'Открыт', tone: 'success' }),
        example('Информация', { label: 'Подсказка', tone: 'info' }),
        example('Предупреждение', { label: 'Закрыт', tone: 'warning' }),
        example('Ошибка', { label: 'Ошибка', tone: 'danger' }),
      ] },
      { title: 'Размеры', rows: [
        example('S', { size: 'sm' }), example('M', { size: 'md' }), example('L', { size: 'lg' }),
      ] },
      { title: 'Поведение', rows: [
        example('Текст'), { label: 'Кнопка', story: 'interactive' },
      ] },
    ],
  },
  'information-badge': {
    usage: ['Используйте для короткого статуса объекта. Значение должно читаться по тексту при смене темы.'],
    specs: [['Высота', '20 px'], ['Отступы слева и справа', '8 px']],
    matrices: [{ rows: [example('Основной', { variant: 'default' }), example('Вторичный', { variant: 'secondary' }), example('С контуром', { variant: 'outline' }), example('Деструктивный', { variant: 'destructive' })] }],
  },
  'information-dotbadge': {
    usage: ['Передайте иконку или другой элемент через children. Используйте showDot, чтобы скрыть точку, когда обновления просмотрены.'],
    specs: [['Размер точки', '8 × 8 px'], ['Положение', 'Правый верхний угол, выступает на 4 px'], ['Цвет', 'Layers/brand/default'], ['Контур', '1 px внутри, цвет фона страницы (--app-bg)']],
    matrices: [{
      rows: [example('Точка видна', { showDot: true }), example('Точка скрыта', { showDot: false })],
      columns: [example('Иконка 16 px', { iconSize: 16 }), example('Иконка 24 px', { iconSize: 24 })],
    }],
  },
  'information-alert': {
    usage: ['Показывайте сообщение рядом с содержимым, к которому оно относится. Если проблему можно решить действием, разместите кнопку рядом с сообщением.'],
    specs: [['Типы', 'error / success / warning / info'], ['Слоты', 'Иконка, заголовок, описание, действие']],
    matrices: [{ rows: [
      example('Ошибка', { presentation: 'error' }), example('С действием', { presentation: 'action' }),
      example('Успех', { presentation: 'success' }), example('Предупреждение', { presentation: 'warning' }),
      example('Информация', { presentation: 'info' }), example('Закрыто', { presentation: 'dismissed' }),
    ] }],
    theme: example('Информационное сообщение', { presentation: 'info' }),
  },
  'information-snackbar': {
    usage: ['Сообщает о результате действия. Краткое уведомление исчезает само, сообщение об ошибке можно закрыть вручную.'],
    specs: [['Доступные типы', 'success / error / info / warning'], ['Таймер', 'Зависит от типа уведомления']],
    matrices: [{ rows: [example('Скрыто'), ...[
      ['Успех', 'success'], ['Ошибка', 'error'], ['Информация', 'info'], ['Предупреждение', 'warning'],
    ].map(([label, feedback]) => frame(label, { feedback }, 196))] }],
    theme: frame('Сохранение', { feedback: 'success' }, 196),
  },
  'information-skeleton': {
    usage: ['Показывайте во время загрузки. Размер и форма должны соответствовать месту будущего содержимого.', 'В примере «Настройки и профиль» выберите раздел в поле section. Уже загруженные данные остаются на экране.'],
    specs: [['Размер примера', '160 × 16 px'], ['Назначение', 'Заполнитель до появления данных']],
    matrices: [{ rows: [example('Загрузка')] }],
  },
  'layout-card': {
    usage: ['Группируйте заголовок, описание и содержимое одного объекта. Сохраняйте понятный порядок чтения.'],
    specs: [['Структура', 'Заголовок, описание и содержимое'], ['Ширина', 'Зависит от контейнера']],
    matrices: [{ rows: [normal] }],
  },
  'layout-resourcecards': {
    usage: ['На главной карточки объединяют примеры отчётов, будущие возможности и ссылки на инструкции.'],
    specs: [['Фон карточки', 'Layers/Layer-01 (surface-02-default)'], ['Кнопка Secondary', 'surface-02-default'], ['Отключённая кнопка', 'surface-disabled'], ['Колонки', 'Три от 640 px, одна на узком экране']],
    matrices: [{ rows: [normal] }],
  },
  'layout-separator': {
    usage: ['Разделяет соседние группы элементов. Направление задаёт orientation.'],
    specs: [['Толщина', '1 px'], ['Длина', 'По размеру контейнера']],
    matrices: [{ rows: [example('Горизонтальный', { orientation: 'horizontal' }), example('Вертикальный', { orientation: 'vertical' })] }],
  },
  'images-avatar': {
    usage: ['Используйте круглый аватар для человека и скруглённый квадрат для команды. Если фотографии нет, показывайте первую букву имени или названия.'],
    specs: [['Размер', '24 × 24 px'], ['Форма', 'Круг или квадрат с радиусом 4 px']],
    matrices: [{ rows: [example('С инициалом'), example('Без имени', { name: '' }), example('Команда', { name: 'Моя команда', shape: 'rounded-square' })] }],
  },
  'iconography-icons': {
    usage: ['Выбирайте иконку по смыслу действия. Доступную подпись задавайте элементу, который выполняет действие.'],
    specs: [['Формат', 'Вектор'], ['Размер в каталоге', '20 px'], ['Наборы', 'Lucide и иконки СВОДа']],
    matrices: [{ rows: [example('Lucide'), { label: 'Иконки СВОДа', story: 'filled' }] }],
    theme: frame('Линейные иконки', {}, 420),
  },
  'overlays-modal': {
    usage: ['Используйте, когда действию нужен отдельный контекст. При открытии фокус остаётся внутри диалога. Свяжите окно с заголовком и описанием.'],
    specs: [['Скругление окна', '16 px'], ['Слоты', 'Шапка (`header`), содержимое (`children`) и действия (`footer`)'], ['Действия в примере', 'Отмена и сохранение']],
    matrices: [{ rows: [example('Закрыто'), frame('Открыто', { initialOpen: true }, 316)] }],
    theme: frame('Новый проект', { initialOpen: true }, 316),
  },
  'overlays-appmodal': {
    usage: ['Используйте для подтверждения и отмены. Передайте собственные действия в footer. На узком экране phoneSheet открывает нижнюю панель.'],
    specs: [['Скругление диалога', '16 px'], ['Слоты', 'Заголовок (title), содержимое (children) и действия (footer)'], ['Адаптивность', 'Диалог на широком экране, нижняя панель на телефоне']],
    matrices: [{ rows: [example('Закрыто'), frame('Диалог', { initialOpen: true, phoneSheet: false }, 300), frame('Свой футер', { initialOpen: true, phoneSheet: false, customFooter: true }, 300), frame('Нижняя панель', { initialOpen: true, phoneSheet: true }, 300)] }],
    theme: frame('Сбор ответов', { initialOpen: true, phoneSheet: false }, 300),
  },
  'overlays-alertdialog': {
    usage: ['Назовите действие в заголовке, в описании объясните его результат. Используйте для подтверждения удаления и других серьёзных действий.'],
    specs: [['Скругление окна', '16 px'], ['Действия', 'Отмена и подтверждение']],
    matrices: [{ rows: [example('Закрыто'), frame('Открыто', { initialOpen: true }, 260)] }],
    theme: frame('Подтверждение удаления', { initialOpen: true }, 260),
  },
  'overlays-bottomsheet': {
    usage: ['Подходит для коротких списков и настроек на узком экране. Панель можно закрыть жестом или по Escape.'],
    specs: [['Положение', 'У нижнего края'], ['Высота', 'По содержимому']],
    matrices: [{ rows: [example('Закрыто'), frame('Открыто', { initialOpen: true }, 300)] }],
    theme: frame('Параметры теста', { initialOpen: true }, 300),
  },
  'overlays-popconfirm': {
    usage: ['Используйте для короткого подтверждения рядом с исходной кнопкой. Деструктивное действие выделяйте цветом.'],
    specs: [['Расположение', 'Рядом с триггером'], ['Действия', 'Отмена и подтверждение']],
    matrices: [{ rows: [
      example('Закрыто'), frame('Открыто', { initialOpen: true }, 240),
      frame('Подтверждение', { initialOpen: true, confirming: true }, 240),
      frame('Деструктивное действие', { initialOpen: true, destructive: true }, 240),
    ] }],
    theme: frame('Архивация опроса', { initialOpen: true }, 240),
  },
  'overlays-popover': {
    usage: ['Показывает короткую форму или пояснение рядом с кнопкой. Открытое состояние содержит элементы, с которыми можно взаимодействовать.'],
    specs: [['Скругление', '8 px'], ['Положение', 'Относительно триггера']],
    matrices: [{ rows: [example('Закрыто'), frame('Открыто', { initialOpen: true }, 240)] }],
    theme: frame('Лимит ответов', { initialOpen: true }, 240),
  },
  'overlays-tooltip': {
    usage: ['Подходит для короткого пояснения. Показывается при наведении и клавиатурном фокусе. Сохраняйте доступное имя кнопки без подсказки.'],
    specs: [['Триггеры', 'Наведение и фокус'], ['Содержимое', 'Короткий текст'], ['Фон', 'Непрозрачность 78%, размытие 16 px']],
    matrices: [{ rows: [example('Скрыто'), frame('Наведение', { initialOpen: true }, 144), frame('Фокус', { initialOpen: true, focused: true }, 144)] }],
    theme: frame('Справка', { initialOpen: true }, 144),
  },
};
