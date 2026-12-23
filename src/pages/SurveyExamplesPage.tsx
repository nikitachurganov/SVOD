import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { SURVEY_EXAMPLES, getExampleMetric } from '../shared/data/surveyExamples';

export const SurveyExamplesPage = () => <div className="app-dashboard-page sv-ui">
  <div className="mx-auto w-full max-w-5xl space-y-5">
    <header className="pt-1">
      <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">Примеры отчётов</h1>
    </header>
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {SURVEY_EXAMPLES.map((example) => {
        const metric = getExampleMetric(example);
        return <li key={example.slug}>
          <Link to={`/surveys/examples/${example.slug}`} className="group flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/50 hover:bg-card-hover active:bg-card-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <Badge variant="outline" className="self-start border-border/80 bg-muted/40 text-[11px] font-medium text-muted-foreground">{example.method}</Badge>
            <div className="flex-1 space-y-1">
              <h2 className="text-sm font-bold leading-snug text-foreground">{example.title}</h2>
              <p className="text-xs leading-relaxed text-muted-foreground">{example.description}</p>
            </div>
            <div className="flex items-end justify-between gap-3 border-t border-border/60 pt-3">
              <div>
                <div className="text-xl font-bold leading-none tabular-nums text-foreground">{metric.value}</div>
                <div className="mt-1 text-[11px] text-muted-foreground">{metric.label}</div>
              </div>
              <div className="text-right text-[11px] text-muted-foreground">{example.responses} ответов · {example.questions.length} вопр. · {example.pages.length} стр.</div>
            </div>
          </Link>
        </li>;
      })}
    </ul>
  </div>
</div>;
