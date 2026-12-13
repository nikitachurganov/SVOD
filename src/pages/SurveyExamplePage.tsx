import { Tabs } from '@/components/ui/tabs';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { formatMean, formatPercent, getExampleMetric, getSurveyExample, sum } from '../shared/data/surveyExamples';
import type { Answer, ExampleAi, ExampleQuestion, MatrixQuestion, SurveyExample, Tone } from '../shared/data/surveyExamples';

type Tab = 'overview' | 'questions' | 'answers' | 'ai';

const TYPE_LABEL: Record<ExampleQuestion['type'], string> = { scale: 'Шкала', matrix: 'Таблица оценок', single: 'Один ответ', multiple: 'Несколько ответов', text: 'Развёрнутый ответ' };

const Bar = ({ label, count, total, tone = 'bg-primary' }: { label: string; count: number; total: number; tone?: string }) => <li className="grid gap-1">
  <div className="flex items-baseline justify-between gap-3 text-xs">
    <span className="text-foreground">{label}</span>
    <span className="shrink-0 tabular-nums text-muted-foreground"><strong className="font-semibold text-foreground">{formatPercent(count, total)}</strong> · {count}</span>
  </div>
  <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className={cn('h-full rounded-full', tone)} style={{ width: `${Math.min(100, (count / total) * 100)}%` }} /></div>
</li>;

const npsTone = (value: number) => value >= 9 ? 'bg-emerald-500' : value >= 7 ? 'bg-muted-foreground/50' : 'bg-rose-400';

// Shades for the scale 1–5 of a table of ratings: the darker, the higher the mark
const MATRIX_TONES = ['bg-primary/15', 'bg-primary/35', 'bg-primary/55', 'bg-primary/75', 'bg-primary'];

const MatrixStats = ({ question }: { question: MatrixQuestion }) => <div className="grid gap-3">
  <ul className="grid gap-3" aria-label="Оценки по строкам">
    {question.rows.map(([label, counts]) => {
      const total = sum(counts);
      return <li key={label} className="grid gap-1 sm:grid-cols-[minmax(0,12rem)_1fr_2.5rem] sm:items-center sm:gap-3">
        <span className="text-xs text-foreground">{label}</span>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={counts.map((count, index) => `${index + 1}: ${count}`).join(', ')}>
          {counts.map((count, index) => <div key={index} className={MATRIX_TONES[index]} style={{ width: `${(count / total) * 100}%` }} />)}
        </div>
        <strong className="text-xs font-semibold tabular-nums text-foreground sm:text-right">{formatMean(counts)}</strong>
      </li>;
    })}
  </ul>
  <div className="flex justify-between gap-3 text-[11px] text-muted-foreground"><span>1 — {question.left}</span><span className="text-right">5 — {question.right}</span></div>
</div>;

const QuestionStats = ({ question, responses }: { question: ExampleQuestion; responses: number }) => {
  if (question.type === 'matrix') return <MatrixStats question={question} />;
  if (question.type === 'text') return <div className="grid gap-2">
    <p className="text-xs text-muted-foreground">Ответили {question.total} из {question.base ?? responses}. Примеры ответов:</p>
    <ul className="grid gap-2">{question.answers.map((answer) => <li key={answer} className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs leading-relaxed text-foreground">«{answer}»</li>)}</ul>
  </div>;
  if (question.type === 'scale') {
    const total = sum(question.counts);
    return <div className="grid gap-3">
      <ul className="grid gap-2.5" aria-label="Распределение оценок">
        {question.counts.map((count, index) => <Bar key={index} label={String(question.min + index)} count={count} total={total} tone={question.kind === 'nps' ? npsTone(question.min + index) : undefined} />)}
      </ul>
      {(question.left || question.right) && <div className="flex justify-between gap-3 text-[11px] text-muted-foreground"><span>{question.min} — {question.left}</span><span className="text-right">{question.min + question.counts.length - 1} — {question.right}</span></div>}
      {question.kind === 'nps' && <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span><i className="mr-1.5 inline-block size-2 rounded-full bg-rose-400 align-middle" />Критики: 0–6</span>
        <span><i className="mr-1.5 inline-block size-2 rounded-full bg-muted-foreground/50 align-middle" />Нейтральные: 7–8</span>
        <span><i className="mr-1.5 inline-block size-2 rounded-full bg-emerald-500 align-middle" />Промоутеры: 9–10</span>
      </div>}
    </div>;
  }
  // «Several answers» are counted against all participants, so the shares can add up to more than 100%
  const total = question.type === 'multiple' ? question.base ?? responses : sum(question.options.map(([, count]) => count));
  return <div className="grid gap-3">
    <ul className="grid gap-2.5" aria-label="Распределение ответов">{question.options.map(([label, count]) => <Bar key={label} label={label} count={count} total={total} />)}</ul>
    {question.type === 'multiple' && <p className="text-[11px] text-muted-foreground">Можно выбрать несколько вариантов, поэтому доли в сумме больше 100%.</p>}
  </div>;
};

const pluralizeQuestions = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'вопрос' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'вопроса' : 'вопросов'}`;

const formatAnswer = (answer: Answer) => answer === null ? 'Не показывался' : Array.isArray(answer) ? answer.join(', ') : String(answer);

const TONE: Record<Tone, { label: string; dot: string }> = {
  positive: { label: 'Позитивные', dot: 'bg-emerald-500' },
  neutral: { label: 'Нейтральные', dot: 'bg-muted-foreground/50' },
  negative: { label: 'Негативные', dot: 'bg-rose-400' },
};

const PRIORITY: Record<ExampleAi['actions'][number]['priority'], { label: string; className: string }> = {
  high: { label: 'Сначала', className: 'border-primary/40 bg-primary/10 text-primary' },
  medium: { label: 'Затем', className: 'border-border/80 bg-muted/40 text-muted-foreground' },
  low: { label: 'Позже', className: 'border-border/80 bg-muted/40 text-muted-foreground' },
};

const ToneDot = ({ tone }: { tone: Tone }) => <i className={cn('inline-block size-2 shrink-0 rounded-full', TONE[tone].dot)} aria-hidden="true" />;

// A short dialogue with the AI about the study: the researcher picks a question and sees the answer
const AskAi = ({ chat }: { chat: ExampleAi['chat'] }) => {
  const [index, setIndex] = useState(0);
  const current = chat[index];
  return <div className="grid gap-4">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Вопросы к ИИ">
      {chat.map((item, number) => <Button key={item.q} type="button" size="xs" variant={number === index ? 'default' : 'outline'} aria-pressed={number === index} onClick={() => setIndex(number)}>{item.q}</Button>)}
    </div>
    <div className="grid gap-3" aria-live="polite">
      <p className="ml-auto max-w-[85%] rounded-2xl bg-muted px-3.5 py-2 text-sm text-foreground">{current.q}</p>
      <p className="max-w-[92%] rounded-2xl border border-border/60 px-3.5 py-2.5 text-sm leading-relaxed text-foreground">{current.a}</p>
    </div>
  </div>;
};

const AiAnalytics = ({ example, onOpenQuestion }: { example: SurveyExample; onOpenQuestion: (number: number) => void }) => {
  const { ai } = example;
  const answered = ai.sentiment.positive + ai.sentiment.neutral + ai.sentiment.negative;
  const maxMentions = Math.max(...ai.themes.map((theme) => theme.mentions));
  return <div className="grid gap-4">
    <Card>
      <CardHeader><h2 className="text-sm font-semibold">Тональность открытых ответов</h2></CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex h-3 overflow-hidden rounded-full bg-muted" role="img" aria-label={(['positive', 'neutral', 'negative'] as Tone[]).map((tone) => `${TONE[tone].label}: ${ai.sentiment[tone]}`).join(', ')}>
          {(['positive', 'neutral', 'negative'] as Tone[]).map((tone) => <div key={tone} className={TONE[tone].dot} style={{ width: `${(ai.sentiment[tone] / answered) * 100}%` }} />)}
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
          {(['positive', 'neutral', 'negative'] as Tone[]).map((tone) => <li key={tone} className="flex items-center gap-1.5"><ToneDot tone={tone} />{TONE[tone].label}: <strong className="font-semibold text-foreground">{formatPercent(ai.sentiment[tone], answered)}</strong> · {ai.sentiment[tone]}</li>)}
        </ul>
        <p className="text-[11px] text-muted-foreground">Разобрано {answered} ответов на вопрос {ai.sentimentQuestion}.</p>
      </CardContent>
    </Card>

    <Card>
      <CardHeader><h2 className="text-sm font-semibold">Темы в комментариях</h2></CardHeader>
      <CardContent>
        <ul className="grid gap-3">
          {ai.themes.map((theme) => <li key={theme.title} className="grid gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="flex min-w-0 items-center gap-2 font-semibold text-foreground"><ToneDot tone={theme.tone} />{theme.title}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{theme.mentions} упоминаний</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className={cn('h-full rounded-full', TONE[theme.tone].dot)} style={{ width: `${(theme.mentions / maxMentions) * 100}%` }} /></div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="min-w-0 flex-1 text-xs leading-relaxed text-muted-foreground">«{theme.quote}»</p>
              <Button type="button" variant="outline" size="xs" onClick={() => onOpenQuestion(theme.question)}>Вопрос {theme.question}</Button>
            </div>
          </li>)}
        </ul>
      </CardContent>
    </Card>

    <Card>
      <CardHeader><h2 className="text-sm font-semibold">Сравнение групп</h2></CardHeader>
      <CardContent>
        <ul className="grid gap-2">{ai.groups.map((group) => <li key={group} className="rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5 text-xs leading-relaxed text-foreground">{group}</li>)}</ul>
      </CardContent>
    </Card>

    <Card>
      <CardHeader><h2 className="text-sm font-semibold">Что делать</h2></CardHeader>
      <CardContent>
        <ol className="grid gap-3">
          {ai.actions.map((action, index) => <li key={action.title} className="grid grid-cols-[1.5rem_1fr] gap-x-2">
            <span className="text-xs font-semibold tabular-nums text-muted-foreground">{index + 1}.</span>
            <div className="grid gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-foreground">{action.title}</h3>
                <Badge variant="outline" className={cn('text-[10px] font-medium', PRIORITY[action.priority].className)}>{PRIORITY[action.priority].label}</Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">{action.why}</p>
            </div>
          </li>)}
        </ol>
      </CardContent>
    </Card>

    <Card>
      <CardHeader><h2 className="text-sm font-semibold">Вопросы к ИИ</h2></CardHeader>
      <CardContent><AskAi chat={ai.chat} /></CardContent>
    </Card>
  </div>;
};

const Overview = ({ example, onOpenQuestion, onOpenAi }: { example: SurveyExample; onOpenQuestion: (number: number) => void; onOpenAi: () => void }) => {
  const metric = getExampleMetric(example);
  return <div className="grid gap-4">
    <div className="grid gap-4 sm:grid-cols-3">
      {[{ label: 'Ответов', value: String(example.responses), hint: '' },{ label: 'Вопросов', value: String(example.questions.length), hint: `${example.pages.length} стр. · ${example.method}` }, metric].map((item) => <Card key={item.label} size="sm">
        <CardContent className="grid gap-1">
          <span className="text-xs text-muted-foreground">{item.label}</span>
          <strong className="text-2xl font-bold leading-none tabular-nums text-foreground">{item.value}</strong>
          {item.hint ? <span className="text-[11px] text-muted-foreground">{item.hint}</span> : null}
        </CardContent>
      </Card>)}
    </div>
    <Card>
      <CardHeader><h2 className="text-sm font-semibold">Задача теста</h2></CardHeader>
      <CardContent className="text-sm leading-relaxed text-muted-foreground">{example.goal}</CardContent>
    </Card>
    <Card>
      <CardHeader><h2 className="text-sm font-semibold">Выводы ИИ</h2></CardHeader>
      <CardContent className="grid gap-3 text-sm leading-relaxed">
        <p className="text-foreground">{example.summary}</p>
        <ul className="grid gap-2">
          {example.findings.map((finding) => <li key={finding.text} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2.5">
            <span className="min-w-0 flex-1 text-xs text-foreground">{finding.text}</span>
            <Button type="button" variant="outline" size="xs" onClick={() => onOpenQuestion(finding.question)}>Вопрос {finding.question}</Button>
          </li>)}
        </ul>
        <div><Button type="button" variant="outline" size="sm" onClick={onOpenAi}>Открыть ИИ-аналитику</Button></div>
      </CardContent>
    </Card>
  </div>;
};

// The key restarts the page on the first tab when another example is opened
export const SurveyExamplePage = () => {
  const { slug } = useParams();
  return <SurveyExampleView key={slug} slug={slug} />;
};

const SurveyExampleView = ({ slug }: { slug?: string }) => {
  const example = getSurveyExample(slug);
  const [tab, setTab] = useState<Tab>('overview');
  // The question a finding points at: the tab opens first, then the page scrolls to it
  const target = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (tab !== 'questions' || !target.current) return;
    document.getElementById(`example-question-${target.current}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target.current = undefined;
  }, [tab]);

  // A finding or a theme points at a question: the tab with the questions opens first, then the page scrolls to it
  const openQuestion = (number: number) => { target.current = number; setTab('questions'); };

  if (!example) return <div className="app-dashboard-page sv-ui"><div className="mx-auto w-full max-w-5xl space-y-3 pt-1">
    <h1 className="text-lg font-bold text-foreground">Пример не найден</h1>
    <Button asChild variant="outline" size="sm"><Link to="/surveys/examples">К списку примеров</Link></Button>
  </div></div>;

  return <div className="app-dashboard-page sv-ui">
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <header className="space-y-2 pt-1">
        <Link to="/surveys/examples" className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="size-3.5" aria-hidden="true" />Все примеры</Link>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">{example.title}</h1>
          <Badge variant="outline" className="border-border/80 bg-muted/40 text-[11px] font-medium text-muted-foreground">Пример · данные вымышленные</Badge>
        </div>
        <p className="text-sm text-muted-foreground">{example.description}</p>
      </header>
      <Tabs<Tab> variant="compact" aria-label="Раздел отчёта" value={tab} onValueChange={setTab} options={[{ label: 'Обзор', value: 'overview' }, { label: 'Вопросы', value: 'questions' }, { label: 'Ответы', value: 'answers' }, { label: 'ИИ-аналитика', value: 'ai' }]} />

      {tab === 'overview' && <Overview example={example} onOpenQuestion={openQuestion} onOpenAi={() => setTab('ai')} />}

      {tab === 'ai' && <AiAnalytics example={example} onOpenQuestion={openQuestion} />}

      {tab === 'questions' && <div className="grid gap-6">
        {example.pages.map((page, pageIndex) => <section key={page} className="grid gap-4" aria-label={`Страница ${pageIndex + 1}: ${page}`}>
          <h2 className="flex items-baseline gap-2 text-sm font-semibold text-foreground">Страница {pageIndex + 1}. {page}<span className="text-xs font-normal text-muted-foreground">{pluralizeQuestions(example.questions.filter((question) => question.page === pageIndex).length)}</span></h2>
          {example.questions.map((question, index) => question.page !== pageIndex ? null : <Card key={question.label} id={`example-question-${index + 1}`} className="scroll-mt-4">
            <CardHeader className="gap-1.5">
              <div className="flex items-center justify-between gap-3 text-[11px] text-muted-foreground"><span>Вопрос {index + 1}</span><Badge variant="outline" className="text-[10px] font-medium">{TYPE_LABEL[question.type]}</Badge></div>
              <h3 className="text-sm font-semibold leading-snug text-foreground">{question.label}</h3>
              {question.condition && <p className="text-[11px] text-muted-foreground">{question.condition}. Видели {question.base} из {example.responses}.</p>}
            </CardHeader>
            <CardContent><QuestionStats question={question} responses={example.responses} /></CardContent>
          </Card>)}
        </section>)}
      </div>}

      {tab === 'answers' && <div className="grid gap-4">
        <p className="text-xs text-muted-foreground">Четыре прохождения из {example.responses}.</p>
        <div className="grid gap-4 md:grid-cols-2">
          {example.respondents.map((answers, index) => <Card key={index} size="sm">
            <CardHeader><h2 className="text-sm font-semibold">Участник {index + 1}</h2></CardHeader>
            <CardContent>
              <dl className="grid gap-2.5">
                {example.questions.map((question, number) => <div key={question.label} className="grid gap-0.5">
                  <dt className="text-[11px] text-muted-foreground">{number + 1}. {question.label}</dt>
                  <dd className={cn('text-xs', answers[number] === null ? 'text-muted-foreground' : 'text-foreground')}>{formatAnswer(answers[number])}</dd>
                </div>)}
              </dl>
            </CardContent>
          </Card>)}
        </div>
      </div>}

      <div><Button asChild size="sm"><Link to="/surveys/templates">Выбрать готовую анкету</Link></Button></div>
    </div>
  </div>;
};
