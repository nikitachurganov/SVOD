import { useNavigate } from 'react-router-dom';
import type { ReactElement } from 'react';
import {
  ArrowUpDown, Blocks, ChartNoAxesCombined, ClipboardList, CodeXml,
  File, Globe, Images, Info, Layers, ListTree, LockKeyhole, MousePointer2,
  PanelsTopLeft, PenLine, Shapes, Shuffle, Split, Star, Timer, TrendingUp,
  UserRoundCheck, Vote, type LucideIcon,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { CreateResearchButton } from './CreateResearchButton';
import { SurveyStartOptions } from './SurveyStartOptions';
import { TestTypeIcon } from './TestTypeIcon';

type TestType = { name: string; description: string; icon: LucideIcon; quickStart?: boolean };
const groups: { title: string; tone: string; types: TestType[] }[] = [
  {
    title: 'Базовые блоки',
    tone: 'bg-selected text-on-selected',
    types: [
      { name: 'Предпочтение', description: 'Сравните несколько изображений и узнайте, какое нравится больше.', icon: Images, quickStart: true },
      { name: 'Сортировка карточек', description: 'Узнайте, как участники группируют идеи по категориям.', icon: Layers },
      { name: 'Пять секунд', description: 'Покажите изображение на пять секунд и спросите, что запомнилось.', icon: Timer, quickStart: true },
    ],
  },
  {
    title: 'UX-тесты',
    tone: 'bg-violet-low text-violet',
    types: [
      { name: 'Figma', description: 'Проверьте, как участники выполняют задание в прототипе Figma.', icon: PanelsTopLeft, quickStart: true },
      { name: 'Сайт', description: 'Посмотрите, как пользователи решают задачу на сайте.', icon: Globe },
      { name: 'Веб-прототип', description: 'Проверьте сценарий в интерактивном HTML-прототипе.', icon: CodeXml },
      { name: 'Первый клик', description: 'Узнайте, куда пользователи нажмут в первую очередь.', icon: MousePointer2 },
      { name: 'Тестирование дерева', description: 'Проверьте, легко ли найти нужный раздел в структуре сайта.', icon: ListTree },
    ],
  },
  {
    title: 'Маркетинг и CX',
    tone: 'bg-pink-low text-[color:var(--semantic-text-pink)]',
    types: [
      { name: 'Ранжирование', description: 'Попросите участников расставить варианты по приоритету.', icon: ArrowUpDown },
      { name: 'NPS®', description: 'Измерьте индекс лояльности клиентов (Net Promoter Score®).', icon: Star },
      { name: 'Модель Кано', description: 'Выясните, какие функции клиенты ожидают, а какие их порадуют.', icon: Blocks },
      { name: 'MaxDiff', description: 'Определите, что для клиентов важнее всего, а что менее важно.', icon: Vote },
      { name: 'Ценовая чувствительность (PSM)', description: 'Найдите диапазон цен, приемлемый для покупателей.', icon: ChartNoAxesCombined },
      { name: 'Gabor-Granger', description: 'Оцените готовность купить продукт по разным ценам.', icon: TrendingUp },
      { name: 'Тест концептов', description: 'Сравните реакции на несколько идей с помощью одинаковых вопросов.', icon: Shapes },
    ],
  },
  {
    title: 'Другое',
    tone: 'bg-fill-hover text-foreground',
    types: [
      { name: 'Скрининг', description: 'Отберите участников теста по ответам на вопросы.', icon: UserRoundCheck },
      { name: 'Сплит-блок', description: 'Распределите участников поровну между группами блоков.', icon: Split },
      { name: 'Рандомизация', description: 'Показывайте блоки в случайном порядке.', icon: Shuffle },
      { name: 'Страница', description: 'Объедините несколько блоков на одной странице.', icon: File },
      { name: 'Соглашение', description: 'Попросите принять условия перед участием в тесте.', icon: PenLine },
      { name: 'Контекст', description: 'Добавьте инструкцию или дополнительную информацию.', icon: Info },
    ],
  },
];

const isAvailable = (name: string) => ['Пять секунд', 'Первый клик'].includes(name);

const card = 'flex w-full min-w-0 flex-col gap-2 rounded-lg bg-fill p-3 text-left text-foreground';

function SurveyDialog({ projectId, children }: { projectId?: string; children: ReactElement }) {
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          if (!(event.currentTarget instanceof HTMLElement)) return;
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true });
        }}
        className="sv-ui max-h-[90dvh] gap-0 bg-background p-0 duration-300 ease-out motion-reduce:data-open:animate-none motion-reduce:data-closed:animate-none sm:max-w-[min(54rem,calc(100%-4rem))]"
        overlayClassName="duration-300 ease-out motion-reduce:data-open:animate-none motion-reduce:data-closed:animate-none"
        header={<DialogTitle className="px-4 pt-4 pr-14 pb-2 text-xl font-bold tracking-tight sm:px-6 sm:pt-5">Как начнем</DialogTitle>}
      >
        <div className="px-4 pt-2 pb-5 sm:px-6 sm:pb-6">
          <SurveyStartOptions projectId={projectId} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

const quickTypes = groups.flatMap(({ types }) => types.filter(type => type.quickStart));

export function QuickTestTypes() {
  const navigate = useNavigate();
  return (
    <div className="flex items-center justify-between gap-5 md:gap-8">
      <div role="group" aria-label="Быстрое создание теста"
        className="no-scrollbar -m-1 flex min-w-0 gap-1 overflow-x-auto p-1">
        <SurveyDialog>
          <Button type="button" variant="secondary" size="sm">
            <ClipboardList className="text-primary" aria-hidden="true" />
            Опрос
          </Button>
        </SurveyDialog>
        <TooltipProvider>
          {quickTypes.map(({ name, icon: Icon }) => name === 'Пять секунд' ? (
            <Button key={name} type="button" variant="secondary" size="sm" onClick={() => navigate('/surveys/new/screens?template=five')}><Icon />{name}</Button>
          ) : (
            <Tooltip key={name}>
              <TooltipTrigger asChild>
                <Button type="button" variant="secondary" size="sm" aria-disabled="true"
                  className="cursor-default aria-disabled:pointer-events-auto">
                  <Icon aria-hidden="true" />
                  {name}
                  <LockKeyhole aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent sideOffset={8}>Этот тип теста скоро появится в сервисе</TooltipContent>
            </Tooltip>
          ))}
        </TooltipProvider>
      </div>
      <CreateResearchButton />
    </div>
  );
}

function SurveyTypeCard({ projectId }: { projectId?: string }) {
  return (
    <SurveyDialog projectId={projectId}>
      <button type="button" aria-label="Опрос"
        className={`${card} transition-colors hover:bg-fill-hover active:bg-[var(--fill-pressed)]`}>
        <span className="flex items-center gap-2 text-sm font-semibold">
          <TestTypeIcon kind="survey" />
          Опрос
        </span>
        <span className="text-[13px] leading-[19px]">Составьте анкету с помощью ИИ, вручную или по шаблону.</span>
      </button>
    </SurveyDialog>
  );
}

export function TestTypePicker({ projectId }: { projectId?: string }) {
  const navigate = useNavigate();
  const open = (template = '') => navigate('/surveys/new/screens?' + new URLSearchParams({ ...(projectId ? { project: projectId } : {}), ...(template ? { template } : {}) }));
  return (
    <div className="@container">
      <div className="grid items-start gap-6 @[480px]:grid-cols-2 @[920px]:grid-cols-4">
        {groups.map(({ title, tone, types }, index) => (
          <section key={title} className="min-w-0 space-y-3">
            <h2 className="text-sm font-semibold text-foreground">{title}</h2>
            <div className="grid gap-3">
              {index === 0 && <SurveyTypeCard projectId={projectId} />}
              {index === 0 && <button className={card} type="button" onClick={() => open()}>
                <span className="flex items-center gap-2 text-sm font-medium"><TestTypeIcon kind="screens" />Экраны</span>
                <span className="text-[13px] leading-[19px]">Покажите макет, изучите клики и прокрутку, задайте вопросы.</span>
              </button>}
              {[...types].sort((a, b) => Number(isAvailable(b.name)) - Number(isAvailable(a.name))).map(({ name, description, icon: Icon }) => (
                <button key={name} type="button" disabled={!isAvailable(name)} onClick={() => open(name === 'Пять секунд' ? 'five' : 'click')} className={`${card} disabled:opacity-50`}>
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span className={`flex size-6 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    {name}
                    {!isAvailable(name) && <LockKeyhole className="ml-auto size-3.5 shrink-0" aria-hidden="true" />}
                  </span>
                  <span className="text-[13px] leading-[19px]">{description}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
