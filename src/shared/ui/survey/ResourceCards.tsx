import { Link } from 'react-router-dom';
import { SURVEY_RESOURCES } from '../../data/surveyResources';
import { Button, HOME_BUTTON_CLASS } from '@/components/ui/button';

const guides = SURVEY_RESOURCES.filter((resource) => resource.slug !== 'results').slice(0, 3);

export const ResourceCards = () => <div className="grid grid-cols-1 gap-[var(--space-4px)] @[640px]:min-h-[186px] @[640px]:grid-cols-3">
  <article className="flex select-none flex-col justify-between rounded-2xl bg-fill p-5">
    <div>
      <h3 className="text-sm font-bold text-foreground/90">Панель респондентов</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Привлекайте целевых участников из проверенной базы респондентов</p>
    </div>
    <div className="pt-4"><Button variant="secondary" size="sm" disabled className={HOME_BUTTON_CLASS}>Скоро появится</Button></div>
  </article>
  <article className="flex flex-col justify-between rounded-2xl bg-fill p-5">
    <div>
      <h3 className="text-sm font-bold text-foreground">Примеры отчётов</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Результаты тестов автоматически анализируются и визуализируются</p>
    </div>
    <div className="pt-4"><Button variant="secondary" size="sm" asChild className={HOME_BUTTON_CLASS}><Link to="/surveys/examples">Смотреть отчёты</Link></Button></div>
  </article>
  <div className="flex flex-col justify-between rounded-2xl bg-fill p-2">
    {guides.map((resource, index) => <div key={resource.slug} className="flex flex-1 flex-col">
      {index > 0 && <div className="my-[2px] h-px shrink-0 bg-border/60" />}
      <Link to={`/surveys/resources/${resource.slug}`} className="flex flex-1 items-center rounded-lg p-3 transition-colors hover:bg-card-hover active:bg-card-pressed">
        <span><span className="block text-xs font-semibold text-foreground">{resource.title}</span><span className="block text-[11px] leading-[1.15] text-muted-foreground">{resource.description}</span></span>
      </Link>
    </div>)}
  </div>
</div>;
