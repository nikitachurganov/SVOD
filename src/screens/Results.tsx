import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useAiConsent } from '@/shared/ui/survey/aiConsent';
import { AiConsentPopover } from '@/shared/ui/survey/AiConsentPopover';
import { aiModelField } from '@/shared/lib/aiModel';
import api from '@/shared/lib/api';
import {
  message,
  names,
  devices,
  resolveAsset,
  type Study,
  type Draft,
  type Device,
  type Material,
  type Question,
} from './model';

type Point = { x: number; y: number; elapsedMs: number; id: string };
type View = {
  step_id: string;
  asset_id: string;
  taps: Point[];
  outcome: string | null;
  duration_ms: number;
  visible_marks: number[];
  max_depth: number;
};
type Answer = {
  id: string;
  question_id: string;
  value: string | string[] | number;
  grades: Record<string, { value: string; revision: number; manual: boolean }>;
};
type ResultRun = {
  id: string;
  state: string;
  started_at: string;
  device: Device;
  views: View[];
  answers: Answer[];
};
export type Report = {
  restricted?: boolean;
  snapshot: Draft;
  urls: Record<string, string>;
  runs: ResultRun[];
  summary: null | {
    stale: boolean;
    count: number;
    total: number;
    sourceIds: string[];
    quotes: string[];
    observations: string[];
    hypotheses: string[];
  };
};
type Estimate = { count: number; batch: number; estimated: number; unit: string; revision: string };
type Kind = 'evaluate' | 'summary';
const percent = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 + '%' : 'Нет данных');
const seconds = (ms: number) => Number((ms / 1000).toFixed(2)) + ' с';
const labels: Record<string, string> = {
  accuracy: 'Точность',
  exact: 'Точный',
  partial: 'Частичный',
  wrong: 'Ошибочный',
  yes: 'Да',
  no: 'Нет',
  brand: 'Бренд',
  product: 'Продукт',
  benefit: 'Выгода',
  click: 'Клик',
  not_found: 'Не нашёл',
  manual: 'Завершил просмотр',
  timeout: 'Время истекло',
  completed: 'Завершено',
  active: 'В процессе',
  interrupted: 'Прервано',
};
const units = (unit: string) => (unit === 'tokens' ? ' токенов' : ' Токенов+');
const choices = (f: Question, a: Answer) =>
  (Array.isArray(a.value) ? a.value : [a.value]).map(
    (v) => f.options.find((o) => o.id === v)?.label ?? (f.type === 'yesNo' ? labels[v] : String(v)),
  );
const answerText = (f: Question, a: Answer) => choices(f, a).join(', ');
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length
    ? seconds((sorted[Math.floor(sorted.length / 2)] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2)
    : 'Нет данных';
};

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="sc-metric">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}

function AiAction({
  id,
  version,
  kind,
  refresh,
}: {
  id: string;
  version: number;
  kind: Kind;
  refresh: () => void;
}) {
  const [estimate, setEstimate] = useState<Estimate>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const consent = useAiConsent(id);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const request = async (run: boolean) => {
    setBusy(true);
    setNote('');
    try {
      const { data } = await api.post(
        '/screens/' + id + '/ai/' + (run ? 'analyses' : 'estimate'),
        { version, kind, revision: estimate?.revision ?? '', ...aiModelField() },
        { headers: { 'Idempotency-Key': key } },
      );
      if (run) {
        setEstimate(undefined);
        setKey(crypto.randomUUID());
        setNote(data.charged == null ? 'Готово' : 'Списано ' + data.charged + units(data.unit));
        refresh();
      } else if (!data.count) setNote('Нет новых ответов для анализа.');
      else setEstimate(data);
    } catch (e) {
      setNote(message(e));
      setEstimate(undefined);
      setKey(crypto.randomUUID());
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="sc-stack">
      {estimate && (
        <small>
          Ответов в выборке {estimate.batch} из {estimate.count}. Ориентировочно {estimate.estimated}
          {units(estimate.unit)}.
        </small>
      )}
      <AiConsentPopover {...consent.popover}>
        <span>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => (estimate ? consent.request(() => void request(true)) : void request(false))}
          >
            {busy
              ? 'Подождите…'
              : estimate
                ? 'Подтвердить запуск'
                : kind === 'evaluate'
                  ? 'Проанализировать ответы'
                  : 'Сформировать сводку'}
          </Button>
        </span>
      </AiConsentPopover>
      {note && <small role="status">{note}</small>}
    </div>
  );
}

export function ScreenReport({
  data,
  id,
  version,
  canEdit,
  refresh,
}: {
  data: Report;
  id: string;
  version: number;
  canEdit: boolean;
  refresh: () => void;
}) {
  const { snapshot, runs, summary } = data;
  const materials = snapshot.steps.filter((s): s is Material => s.type === 'material');
  const questions = snapshot.steps.flatMap((s) => s.fields ?? []);
  const [step, setStep] = useState(materials[0].id);
  const [device, setDevice] = useState<Device>(runs[0]?.device ?? snapshot.devices[0]);
  const [filter, setFilter] = useState('all');
  const [layer, setLayer] = useState('first');
  const [selected, select] = useState('');
  const [broken, setBroken] = useState('');
  const [error, setError] = useState('');
  const material = materials.find((m) => m.id === step)!;
  const file = resolveAsset(material, device, snapshot.scale);
  const finished = runs.filter((r) => r.state === 'completed').length;
  const views = runs
    .filter(
      (r) =>
        r.device === device && (filter === 'all' || (r.state === 'completed') === (filter === 'completed')),
    )
    .flatMap((run) =>
      run.views.filter((v) => v.step_id === step && v.asset_id === file).map((view) => ({ view, run })),
    );
  const selectedRun = runs.find((r) => r.id === selected);
  const points = views.flatMap(({ view, run }) =>
    (layer === 'first' ? view.taps.slice(0, 1) : view.taps).map((t) => ({ ...t, run })),
  );
  const count = (reason: string) => views.filter(({ view }) => view.outcome === reason).length;
  const interrupted = views.filter(({ view, run }) => !view.outcome && run.state === 'interrupted').length;
  const skipped = count('not_found') + count('timeout');
  const answers = runs.flatMap((r) => r.answers.map((a) => ({ ...a, run: r })));
  const correct = async (a: Answer, criterion: string, value: string) => {
    setError('');
    try {
      await api.patch(
        '/screens/' + id + '/answers/' + a.id + '/evaluation',
        { criterion, value, revision: a.grades[criterion].revision },
        { params: { version } },
      );
      refresh();
    } catch (e) {
      setError(message(e));
    }
  };
  const show = (r: ResultRun) => {
    select(r.id);
    requestAnimationFrame(() =>
      document.getElementById('screen-detail')?.scrollIntoView({ block: 'center' }),
    );
  };
  return (
    <div className="sc-stack">
      <div className="sc-metrics">
        <Metric label="Начали" value={runs.length} />
        <Metric label="Завершили" value={finished} />
        <Metric label="Не завершили" value={runs.length - finished} />
        <Metric label="Доля завершений" value={percent(finished, runs.length)} />
      </div>
      {data.restricted && (
        <p className="sc-card" role="status">
          Доступ ограничен тарифом. Показатели и выводы рассчитаны только по доступным прохождениям.
        </p>
      )}
      {!runs.length ? (
        !data.restricted && (
          <div className="sc-card">
            Пока никто не начал тест. Отправьте участникам ссылку из раздела «Публикация».
          </div>
        )
      ) : (
        <>
          <section className="sc-card sc-stack">
            <h2>Карты взаимодействий</h2>
            <div className="sc-line">
              <select aria-label="Материал" value={step} onChange={(e) => setStep(e.target.value)}>
                {materials.map((s, i) => (
                  <option key={s.id} value={s.id}>
                    {i + 1}. {s.instruction.slice(0, 55) || 'Материал'}
                  </option>
                ))}
              </select>
              <select
                aria-label="Устройство"
                value={device}
                onChange={(e) => setDevice(e.target.value as Device)}
              >
                {devices
                  .filter((d) => snapshot.devices.includes(d))
                  .map((d) => (
                    <option key={d} value={d}>
                      {names[d]}
                    </option>
                  ))}
              </select>
              <select aria-label="Прохождения" value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="all">Все прохождения</option>
                <option value="completed">Завершённые</option>
                <option value="other">Незавершённые</option>
              </select>
            </div>
            <div className="sc-options">
              {[
                ['first', 'Первые клики'],
                ['all', 'Все клики'],
                ['scroll', 'Прокрутка'],
              ].map(([k, name]) => (
                <button type="button" aria-pressed={layer === k} key={k} onClick={() => setLayer(k)}>
                  {name}
                </button>
              ))}
            </div>
            {!views.length ? (
              <p>Нет показов по выбранным условиям.</p>
            ) : (
              <>
                <div className="sc-metrics">
                  <Metric label="Показы" value={views.length} />
                  <Metric
                    label="Медиана просмотра"
                    value={median(views.filter((x) => x.view.outcome).map((x) => x.view.duration_ms))}
                  />
                  {layer !== 'scroll' && material.maps.clicks && (
                    <>
                      <Metric label="Нажатия" value={points.length} />
                      <Metric label="Нажавшие участники" value={new Set(points.map((p) => p.run.id)).size} />
                    </>
                  )}
                </div>
                {material.end.mode === 'first_click' && (
                  <>
                    <div className="sc-metrics">
                      <Metric
                        label="До клика · медиана"
                        value={median(views.flatMap((v) => v.view.taps.slice(0, 1).map((t) => t.elapsedMs)))}
                      />
                      <Metric label="Без клика" value={percent(skipped, skipped + count('click'))} />
                      <Metric label="Не нашёл" value={count('not_found')} />
                      <Metric label="Истекло время" value={count('timeout')} />
                      <Metric
                        label={'Прервано · ' + interrupted}
                        value={percent(interrupted, views.length)}
                      />
                    </div>
                    <small>
                      Доля без клика считается среди завершённых заданий. Прерванные показы учитываются
                      отдельно.
                    </small>
                  </>
                )}
                {!material.maps[layer === 'scroll' ? 'scroll' : 'clicks'] ? (
                  <p>Эта карта отключена для выбранного материала.</p>
                ) : (
                  <>
                    {layer !== 'scroll' && !points.length && <p>Пока нет нажатий.</p>}
                    {layer === 'scroll' && (
                      <small>
                        Отметки показывают, какая часть макета попала в видимую область. Это не подтверждает
                        прочтение.
                      </small>
                    )}
                    <div className="sc-map-scroll">
                      <div className="sc-map" style={{ maxWidth: device === 'mobile' ? 400 : 1000 }}>
                        {broken === data.urls[file!] && (
                          <p role="alert">
                            Не удалось загрузить макет. Обновите результаты, чтобы повторить загрузку.
                          </p>
                        )}
                        <img
                          src={data.urls[file!]}
                          alt="Карта на макете"
                          onError={() => setBroken(data.urls[file!])}
                          onLoad={() => setBroken('')}
                        />
                        {broken === data.urls[file!]
                          ? null
                          : layer === 'scroll'
                            ? [25, 50, 75, 100].map((mark) => (
                                <div className="sc-depth" key={mark} style={{ top: mark + '%' }}>
                                  <span>
                                    {mark}% высоты ·{' '}
                                    {percent(
                                      views.filter((x) => x.view.visible_marks.includes(mark)).length,
                                      views.length,
                                    )}{' '}
                                    показов
                                  </span>
                                </div>
                              ))
                            : points.map((p, i) => (
                                <button
                                  type="button"
                                  className="sc-point"
                                  key={p.id}
                                  style={{ left: p.x * 100 + '%', top: p.y * 100 + '%' }}
                                  aria-label={'Нажатие ' + (i + 1) + ' через ' + seconds(p.elapsedMs)}
                                  onClick={() => show(p.run)}
                                />
                              ))}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </section>
          {selectedRun && (
            <section id="screen-detail" className="sc-card sc-stack">
              <div className="sc-line">
                <h2>Прохождение №{runs.length - runs.indexOf(selectedRun)}</h2>
                <Button variant="outline" onClick={() => select('')}>
                  Закрыть
                </Button>
              </div>
              <p>
                {names[selectedRun.device]} · {labels[selectedRun.state]} ·{' '}
                {new Date(selectedRun.started_at).toLocaleString('ru')}
              </p>
              {selectedRun.views.map((v, i) => (
                <div key={v.step_id}>
                  <strong>
                    Материал {i + 1} · {labels[v.outcome ?? selectedRun.state]} · {seconds(v.duration_ms)}
                  </strong>
                  <p>
                    Нажатий {v.taps.length}. Глубина {Math.round(v.max_depth * 100)}%
                  </p>
                  {v.taps.map((t) => (
                    <small key={t.id}>
                      X {Math.round(100 * t.x)}%, Y {Math.round(100 * t.y)}% · {seconds(t.elapsedMs)}{' '}
                    </small>
                  ))}
                </div>
              ))}
              {selectedRun.answers.map((a) => {
                const f = questions.find((q) => q.id === a.question_id)!;
                return (
                  <div key={a.id}>
                    <strong>{f.label}</strong>
                    <p>{answerText(f, a)}</p>
                  </div>
                );
              })}
            </section>
          )}
          <details className="sc-card">
            <summary>Все прохождения · {runs.length}</summary>
            {runs.map((r, i) => (
              <button className="sc-item" key={r.id} onClick={() => show(r)}>
                №{runs.length - i} · {names[r.device]} · {labels[r.state]} ·{' '}
                {new Date(r.started_at).toLocaleString('ru')}
              </button>
            ))}
          </details>
          {questions.length > 0 && (
            <section className="sc-card sc-stack">
              <h2>Ответы · вся версия</h2>
              {questions.map((f) => {
                const values = answers.filter((a) => a.question_id === f.id);
                const criteria =
                  f.metric === 'accuracy'
                    ? ['accuracy']
                    : f.metric === 'recall'
                      ? ['product', 'brand', 'benefit']
                      : [];
                return (
                  <details key={f.id}>
                    <summary>
                      {f.label} · {values.length}
                    </summary>
                    {f.criteria && <p>Критерии — {f.criteria}</p>}
                    {criteria.map((k) => {
                      const graded = values.filter((a) => a.grades[k]);
                      return (
                        <div key={k}>
                          <strong>
                            {labels[k]} · оценено {graded.length} из {values.length}
                          </strong>
                          {(k === 'accuracy' ? ['exact', 'partial', 'wrong'] : ['yes']).map((v) => (
                            <p key={v}>
                              {labels[v]} ·{' '}
                              {percent(graded.filter((a) => a.grades[k].value === v).length, graded.length)}
                            </p>
                          ))}
                        </div>
                      );
                    })}
                    {!['shortText', 'longText'].includes(f.type) &&
                      [...new Set(values.flatMap((a) => choices(f, a)))].map((v) => {
                        const n = values.filter((a) => choices(f, a).includes(v)).length;
                        return (
                          <p key={v}>
                            {v} · {n} ({percent(n, values.length)})
                          </p>
                        );
                      })}
                    {values.map((a) => (
                      <div key={a.id} className="sc-line sc-field">
                        <button type="button" className="sc-text" onClick={() => show(a.run)}>
                          {answerText(f, a)}
                        </button>
                        {Object.entries(a.grades).map(([k, g]) => (
                          <label key={k}>
                            {labels[k]}
                            {g.manual ? ' · вручную' : ''}
                            <select
                              disabled={!canEdit}
                              value={g.value}
                              onChange={(e) => void correct(a, k, e.target.value)}
                            >
                              {(k === 'accuracy' ? ['exact', 'partial', 'wrong'] : ['yes', 'no']).map((v) => (
                                <option key={v} value={v}>
                                  {labels[v]}
                                </option>
                              ))}
                            </select>
                          </label>
                        ))}
                      </div>
                    ))}
                  </details>
                );
              })}
              {error && <div role="alert">{error}</div>}
            </section>
          )}
          {questions.some((f) => ['shortText', 'longText'].includes(f.type)) && (
            <section className="sc-card sc-stack">
              <h2>ИИ-анализ</h2>
              {canEdit && (
                <div className="sc-line">
                  {(['evaluate', 'summary'] as const).map((kind) => (
                    <AiAction key={kind} {...{ id, version, kind, refresh }} />
                  ))}
                </div>
              )}
              {summary && (
                <>
                  <p>
                    Ответили {summary.count} · в сводке {summary.sourceIds.length} из {summary.total} ответов{' '}
                    {summary.stale ? ' · данные обновились' : ''}
                  </p>
                  {summary.count < 5 && <small>Мало данных для обобщения.</small>}
                  <h3>Наблюдения</h3>
                  {summary.observations.map((x, i) => (
                    <p key={i}>{x}</p>
                  ))}
                  <h3>Гипотезы</h3>
                  {summary.hypotheses.map((x, i) => (
                    <p key={i}>{x}</p>
                  ))}
                  {summary.quotes.map((k) => {
                    const a = answers.find((x) => x.id === k);
                    return (
                      a && (
                        <button key={k} className="sc-text" onClick={() => show(a.run)}>
                          «{a.value}»
                        </button>
                      )
                    );
                  })}
                </>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

export function Results({ study, canEdit }: { study: Study; canEdit: boolean }) {
  const [version, setVersion] = useState(study.versions[0]?.number);
  const [revision, load] = useState(0);
  const [data, set] = useState<Report>();
  const [error, fail] = useState('');
  useEffect(() => {
    if (!version) return;
    const controller = new AbortController();
    const update = () =>
      api
        .get<Report>('/screens/' + study.id + '/results', { params: { version }, signal: controller.signal })
        .then((r) => {
          if (!controller.signal.aborted) {
            set(r.data);
            fail('');
          }
        })
        .catch((e) => {
          if (!controller.signal.aborted) fail(message(e));
        });
    void update();
    const interval = setInterval(() => {
      if (!document.hidden) void update();
    }, 30000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, [study.id, version, revision]);
  if (!version) return <p className="sc-card">Опубликуйте тест, чтобы начать собирать результаты.</p>;
  return (
    <div className="sc-stack">
      <div className="sc-line">
        <select
          aria-label="Версия исследования"
          value={version}
          onChange={(e) => {
            set(undefined);
            setVersion(Number(e.target.value));
          }}
        >
          {study.versions.map((v) => (
            <option value={v.number} key={v.number}>
              Версия {v.number} · {new Date(v.published_at).toLocaleString('ru')}
            </option>
          ))}
        </select>
        <Button variant="outline" onClick={() => load((i) => i + 1)}>
          Обновить
        </Button>
      </div>
      {error && (
        <div className="sc-error" role="alert">
          {error}
        </div>
      )}
      {data ? (
        <ScreenReport
          key={version}
          {...{ data, id: study.id, version, canEdit }}
          refresh={() => load((i) => i + 1)}
        />
      ) : (
        !error && <p>Загружаем результаты…</p>
      )}
    </div>
  );
}
