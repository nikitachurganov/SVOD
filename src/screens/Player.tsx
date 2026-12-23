import { useCallback, useEffect, useMemo, useRef, useState, Suspense } from 'react';
import { isAxiosError } from 'axios';
import { useParams } from 'react-router-dom';
import { ArrowRight, Timer, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FormFillRenderer, type FormFillRendererHandle } from '@/shared/ui/form-fill/FormFillRenderer';
import { useFormStore } from '@/shared/hooks/useFormStore';
import {
  publicApi,
  message,
  participantSteps,
  resolveAsset,
  type Material,
  type Questions,
  type Device,
  type Study,
} from './model';
import './screens.css';

export type Shot = Material & { url: string };
type Run = {
  id: string;
  version: number;
  index: number;
  total: number;
  seq: number;
  completed: boolean;
  shown?: boolean;
  step: Shot | Questions | null;
};
type Action = {
  type: 'shown' | 'scroll' | 'tap' | 'end';
  elapsedMs: number;
  x?: number;
  y?: number;
  pointer?: string;
  marks?: number[];
  maxDepth?: number;
  reason?: string;
};
type AnswerValues = Record<string, unknown>;
type Send = (event: Action, last: boolean, answers?: AnswerValues) => void;
type Packet = {
  path: '/events' | '/answers';
  data: { stepId: string; answers?: AnswerValues; events?: (Action & { id: string; seq: number })[] };
};
type RejectedAnswers = { stepId: string; answers: AnswerValues; message: string };
type Session = {
  key: string;
  id?: string;
  seq: number;
  queue: Packet[];
  rejected?: RejectedAnswers;
  device: Device;
};
const classify = (): Device =>
  matchMedia('(max-width: 800px) and (pointer: coarse)').matches ? 'mobile' : 'desktop';

function visiblePart(top: number, height: number, start: number, end: number) {
  const low = Math.max(0, (start - top) / height);
  const high = Math.min(1, (end - top) / height);
  if (low >= high) return { marks: [], maxDepth: 0 };
  return {
    marks: [25, 50, 75, 100].filter((n) => n >= low * 100 - 0.001 && n <= high * 100 + 0.001),
    maxDepth: high,
  };
}

export function MaterialViewer({
  step,
  send,
  clockKey,
  resumed,
  reload,
  answerError,
}: {
  step: Shot;
  send: Send;
  clockKey?: string;
  resumed?: boolean;
  reload?: () => void;
  answerError?: RejectedAnswers;
}) {
  const inlineFields = step.end.mode === 'manual' && step.fields?.length ? step.fields : null;
  const holder = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [ended, setEnded] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const limit = step.end.mode === 'manual' ? null : step.end.timeoutMs;
  const [remaining, setRemaining] = useState(limit ?? 0);
  const down = useRef<{ id: number; x: number; y: number; t: number; scroll: number } | null>(null);
  const done = useRef(false);
  useEffect(() => {
    if (answerError) done.current = false;
  }, [answerError]);
  const elapsed = useRef(0);
  const start = useRef<number | null>(null);
  const shown = useRef(Boolean(resumed));
  const emit = useRef(send);
  useEffect(() => {
    emit.current = send;
  }, [send]);
  const time = () =>
    Math.round(elapsed.current + (start.current === null ? 0 : performance.now() - start.current));
  const finish = useCallback(
    (action: Action) => {
      if (done.current) return;
      done.current = true;
      setEnded(true);
      emit.current(
        limit && action.elapsedMs >= limit ? { type: 'end', reason: 'timeout', elapsedMs: limit } : action,
        true,
      );
    },
    [limit],
  );
  useEffect(() => {
    if (!ready || ended) return;
    const frame = holder.current!;
    const image = img.current!;
    const seen = new Set<number>();
    let deepest = 0;
    let pending = 0;
    function measure() {
      if (done.current || document.hidden || !step.maps.scroll) return;
      const rect = image.getBoundingClientRect(),
        box = frame.getBoundingClientRect();
      if (!rect.height) return;
      const { marks, maxDepth } = visiblePart(
        rect.top,
        rect.height,
        Math.max(0, box.top),
        Math.min(innerHeight, box.bottom),
      );
      if (!marks.some((n) => !seen.has(n)) && maxDepth <= deepest + 0.01) return;
      marks.forEach((n) => seen.add(n));
      deepest = Math.max(deepest, maxDepth);
      emit.current({ type: 'scroll', marks, maxDepth: deepest, elapsedMs: time() }, false);
    }
    const update = () => {
      if (done.current || document.hidden) return;
      const ms = time();
      if (clockKey) sessionStorage.setItem(clockKey, String(ms));
      if (limit) {
        setRemaining(Math.max(0, limit - ms));
        if (ms >= limit) finish({ type: 'end', reason: 'timeout', elapsedMs: limit });
      }
    };
    const pause = () => {
      elapsed.current = time();
      start.current = null;
      if (clockKey) sessionStorage.setItem(clockKey, String(elapsed.current));
    };
    const visibility = () => {
      setHidden(document.hidden);
      if (document.hidden) {
        pause();
        return;
      }
      if (start.current === null) start.current = performance.now();
      if (!shown.current) {
        shown.current = true;
        emit.current({ type: 'shown', elapsedMs: 0 }, false);
      }
      update();
      measure();
    };
    if (clockKey && resumed) elapsed.current = Number(sessionStorage.getItem(clockKey) ?? 0);
    visibility();
    const timer = setInterval(update, 100);
    const onScroll = () => {
      down.current = null;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(measure);
    };
    frame.addEventListener('scroll', onScroll);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pause);
    window.addEventListener('resize', measure);
    return () => {
      clearInterval(timer);
      cancelAnimationFrame(pending);
      pause();
      frame.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('resize', measure);
    };
  }, [ready, ended, step, limit, finish, clockKey, resumed]);
  if (ended)
    return (
      <div role="status" className="sc-card">
        Сохраняем результат…
      </div>
    );
  return (
    <section className="sc-view">
      <div className="sc-line sc-task">
        <strong>{step.instruction || 'Изучите изображение'}</strong>
        {limit != null && (
          <span className="sc-tag">
            <Timer size={15} />
            {Math.ceil(remaining / 1000)} с
          </span>
        )}
      </div>
      <div className="sc-image" ref={holder}>
        {!ready && (
          <div className="sc-card" role="status">
            {failed ? 'Не удалось открыть изображение.' : 'Загружаем изображение…'}
            {failed && (
              <Button
                onClick={() => {
                  setFailed(false);
                  setRetry((n) => n + 1);
                  reload?.();
                }}
              >
                Повторить
              </Button>
            )}
          </div>
        )}
        <img
          key={retry}
          src={step.url}
          ref={img}
          alt="Макет для исследования"
          draggable={false}
          style={{ visibility: ready && !hidden ? 'visible' : 'hidden' }}
          onLoad={async (e) => {
            const target = e.currentTarget;
            try {
              await target.decode();
              requestAnimationFrame(() => {
                if (target.isConnected) {
                  setFailed(false);
                  setReady(true);
                }
              });
            } catch {
              setFailed(true);
            }
          }}
          onError={() => {
            setReady(false);
            setFailed(true);
          }}
          onPointerDown={(e) => {
            down.current =
              e.isPrimary && e.button === 0
                ? {
                    id: e.pointerId,
                    x: e.clientX,
                    y: e.clientY,
                    t: performance.now(),
                    scroll: holder.current!.scrollTop,
                  }
                : null;
          }}
          onPointerCancel={() => {
            down.current = null;
          }}
          onPointerUp={(e) => {
            const p = down.current;
            down.current = null;
            if (
              !p ||
              !ready ||
              !shown.current ||
              done.current ||
              p.id !== e.pointerId ||
              p.scroll !== holder.current!.scrollTop ||
              Math.hypot(p.x - e.clientX, p.y - e.clientY) > 10 ||
              (e.pointerType === 'touch' && performance.now() - p.t > 500)
            )
              return;
            const r = e.currentTarget.getBoundingClientRect(),
              x = (e.clientX - r.left) / r.width,
              y = (e.clientY - r.top) / r.height;
            if (x < 0 || y < 0 || x > 1 || y > 1) return;
            const action: Action = {
              type: 'tap',
              elapsedMs: time(),
              pointer: e.pointerType || 'mouse',
              x,
              y,
            };
            if (step.end.mode === 'first_click') finish(action);
            else if (step.maps.clicks && (!limit || action.elapsedMs < limit)) emit.current(action, false);
          }}
        />
        {inlineFields && ready && (
          <div className="sc-inline-questions">
            <Ask
              step={{ id: step.id, fields: inlineFields }}
              error={answerError}
              submit={(answers) => {
                if (done.current || !shown.current) return;
                done.current = true;
                emit.current({ type: 'end', reason: 'manual', elapsedMs: time() }, true, answers);
              }}
            />
          </div>
        )}
      </div>
      {!inlineFields &&
        (step.end.mode === 'manual' || (step.end.mode === 'first_click' && step.end.allowNotFound)) && (
          <div className="sc-controls">
            <Button
              disabled={!ready}
              onClick={() =>
                finish({
                  type: 'end',
                  reason: step.end.mode === 'manual' ? 'manual' : 'not_found',
                  elapsedMs: time(),
                })
              }
            >
              {step.end.mode === 'manual' ? 'Завершить просмотр' : 'Не нашёл'}
            </Button>
          </div>
        )}
    </section>
  );
}

function Ask({
  step,
  submit,
  error,
}: {
  step: Pick<Questions, 'id' | 'fields'>;
  submit: (v: AnswerValues) => void;
  error?: RejectedAnswers;
}) {
  const ref = useRef<FormFillRendererHandle>(null);
  const initial = useRef(error?.answers);
  const attach = useCallback((handle: FormFillRendererHandle | null) => {
    ref.current = handle;
    if (handle && initial.current) {
      handle.setFieldsValue(initial.current);
      initial.current = undefined;
    }
  }, []);
  const form = useFormStore();
  const [locked, setLocked] = useState(false);
  const pages = useMemo(
    () => [{ id: step.id, title: '', fields: step.fields.map((f) => ({ ...f, description: '' })) }],
    [step.id, step.fields],
  );
  return (
    <div className="sc-card sc-stack">
      <Suspense fallback="Загружаем вопросы…">
        <div inert={locked && !error}>
          <FormFillRenderer pages={pages} pageIndex={0} legacyStore={form} ref={attach} />
        </div>
        {error && (
          <p role="alert" className="sc-error">
            {error.message}
          </p>
        )}
        <Button
          disabled={locked && !error}
          onClick={async () => {
            if (!ref.current) return;
            try {
              const values = { ...(await ref.current.validateFields()) };
              for (const f of step.fields) {
                const v = values[f.id];
                if (f.type === 'rating' && v && typeof v === 'object' && 'value' in v) values[f.id] = v.value;
              }
              setLocked(true);
              submit(values);
            } catch {
              /* Field validation is shown inline. */
            }
          }}
        >
          Продолжить <ArrowRight />
        </Button>
      </Suspense>
    </div>
  );
}

export function Preview({ study, device }: { study: Study; device: Device }) {
  const [index, advance] = useState(-1);
  const [viewEnded, setViewEnded] = useState(false);
  const d = study.draft,
    s = participantSteps(d)[index];
  const next = () => {
    setViewEnded(false);
    advance((i) => i + 1);
  };
  if (!d.devices.includes(device))
    return <div className="sc-card">Нет доступной версии для этого устройства.</div>;
  const title = d.welcomeTitle ?? d.name;
  if (index === -1)
    return (
      <div className="sc-card sc-stack">
        {title.trim() && <h2>{title}</h2>}
        {d.welcome && <p className="whitespace-pre-wrap">{d.welcome}</p>}
        <Button onClick={next}>
          Начать <ArrowRight />
        </Button>
      </div>
    );
  if (!s)
    return (
      <div className="sc-card">
        Предпросмотр завершён. <Button onClick={() => advance(-1)}>Повторить</Button>
      </div>
    );
  if (s.type === 'questions') return <Ask key={s.id} step={s} submit={next} />;
  if (viewEnded && s.fields?.length)
    return <Ask key={s.id} step={{ id: s.id, fields: s.fields }} submit={next} />;
  const file = study.assets[resolveAsset(s, device, d.scale) ?? ''];
  if (!file) return <div className="sc-card">Нет доступной версии для этого устройства.</div>;
  return (
    <MaterialViewer
      key={s.id}
      step={{ ...s, url: file.url }}
      send={(_, last) => {
        if (!last) return;
        if (s.end.mode !== 'manual' && s.fields?.length) setViewEnded(true);
        else next();
      }}
    />
  );
}

export function PublicPlayer() {
  const { token = '' } = useParams();
  return <Participant key={token} token={token} />;
}

function Participant({ token }: { token: string }) {
  const storage = 'svod.run.' + token;
  const [session] = useState<Session>(
    () =>
      JSON.parse(sessionStorage.getItem(storage) ?? 'null') ?? {
        key: crypto.randomUUID() + crypto.randomUUID(),
        queue: [],
        seq: 0,
        device: classify(),
      },
  );
  const [intro, setIntro] = useState<{ name: string; welcome: string; version: number }>();
  const [run, setRun] = useState<Run>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const runLoaded = useRef(false);
  const [rejected, setRejected] = useState(session.rejected);
  const answerError = rejected?.stepId === run?.step?.id ? rejected : undefined;
  const pending = useRef(false);
  const save = useCallback(
    () => sessionStorage.setItem(storage, JSON.stringify(session)),
    [session, storage],
  );
  const headers = useMemo(() => ({ 'X-Run-Key': session.key }), [session]);
  const base = '/public/screens/';
  const accept = useCallback(
    (value: Run) => {
      runLoaded.current = true;
      if (value.completed) sessionStorage.removeItem(storage);
      else {
        session.id = value.id;
        session.seq = Math.max(session.seq, value.seq);
        save();
      }
      setRun((old) =>
        old?.id === value.id &&
        old.index === value.index &&
        old.step?.type === value.step?.type &&
        !value.completed
          ? old
          : value,
      );
    },
    [storage, session, save],
  );

  const handleFailure = useCallback(
    (e: unknown) => {
      const status = isAxiosError(e) ? e.response?.status : undefined;
      if (status === 410 || status === 403 || status === 404) {
        sessionStorage.removeItem(storage);
        session.queue.length = 0;
        delete session.id;
        runLoaded.current = false;
        setRun(undefined);
        setIntro(undefined);
      } else if (status === 409 || (status === 422 && session.id)) {
        // Re-read the canonical step after a conflicting write from another tab.
        session.queue.length = 0;
        session.seq = 0;
        save();
        runLoaded.current = false;
        setRun(undefined);
        setIntro(undefined);
      }
      setError(message(e));
    },
    [save, session, storage],
  );
  const flush = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    setError('');
    try {
      while (session.queue.length) {
        const p = session.queue[0];
        const { data } = await publicApi.post<Run>(base + 'runs/' + session.id + p.path, p.data, { headers });
        session.queue.shift();
        // An offline queue may already contain the end of this view.
        if (session.queue.length) save();
        else accept(data);
      }
    } catch (e) {
      const packet = session.queue[0];
      if (isAxiosError(e) && e.response?.status === 422 && packet?.data.answers) {
        // Keep rejected answers available for correction, even after a reload.
        session.queue.shift();
        if (packet.path === '/events') session.seq--;
        const detail = e.response.data?.detail;
        session.rejected = {
          stepId: packet.data.stepId,
          answers: packet.data.answers,
          message:
            detail === 'answer_too_long'
              ? 'Сократите ответ до 10 000 символов.'
              : detail?.code === 'answers_too_large'
                ? 'Сократите ответы на этой странице.'
                : 'Проверьте ответы и попробуйте ещё раз.',
        };
        save();
        setRejected(session.rejected);
        if (!runLoaded.current) {
          const restored = await publicApi
            .get<Run>(base + 'runs/' + session.id, { headers })
            .catch(handleFailure);
          if (restored) accept(restored.data);
        }
      } else handleFailure(e);
    } finally {
      pending.current = false;
    }
  }, [session, headers, save, accept, handleFailure]);
  const init = useCallback(async () => {
    setError('');
    try {
      if (session.id) {
        if (session.queue.length) {
          await flush();
          return;
        }
        const r = await publicApi.get<Run>(base + 'runs/' + session.id, { headers });
        setRun(r.data);
        accept(r.data);
      } else {
        const r = await publicApi.get(base + token, { params: { device: session.device } });
        setIntro(r.data);
      }
    } catch (e) {
      handleFailure(e);
    }
  }, [token, session, headers, accept, flush, handleFailure]);
  useEffect(() => {
    void init();
  }, [init]);
  useEffect(() => {
    if (!run || run.completed) return;
    const timer = setInterval(() => {
      if (!document.hidden)
        void publicApi.post(base + 'runs/' + run.id + '/heartbeat', null, { headers }).catch((e) => {
          if (e.response?.status === 410) handleFailure(e);
        });
    }, 60000);
    window.addEventListener('online', flush);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', flush);
    };
  }, [run, headers, flush, handleFailure]);
  const enqueue = (path: Packet['path'], data: Omit<Packet['data'], 'stepId'>) => {
    if (!run?.step) return;
    if (data.answers) {
      delete session.rejected;
      setRejected(undefined);
    }
    session.queue.push({ path, data: { ...data, stepId: run.step.id } });
    save();
    void flush();
  };
  const begin = async () => {
    setBusy(true);
    setError('');
    save();
    try {
      accept(
        (
          await publicApi.post<Run>(
            base + token + '/runs',
            { version: intro?.version, device: session.device },
            { headers },
          )
        ).data,
      );
    } catch (e) {
      handleFailure(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="sv-ui sc sc-public">
      {error && (
        <div role="alert" className="sc-error">
          {error}{' '}
          <Button variant="outline" onClick={() => (session.queue.length ? void flush() : void init())}>
            Повторить
          </Button>
        </div>
      )}
      {!run && intro && (
        <div className="sc-card sc-stack">
          {intro.name.trim() && <h1>{intro.name}</h1>}
          {intro.welcome && <p className="whitespace-pre-wrap">{intro.welcome}</p>}
          <Button disabled={busy} onClick={begin}>
            Начать <ArrowRight />
          </Button>
        </div>
      )}
      {!run && !intro && !error && <div role="status">Загружаем тест…</div>}
      {run?.completed && (
        <div className="sc-card sc-stack">
          <CheckCircle2 size={32} />
          <h1>Спасибо за участие!</h1>
          <p>Результаты сохранены. Окно можно закрыть.</p>
        </div>
      )}
      {run?.step?.type === 'questions' && (
        <Ask
          key={run.index}
          step={run.step}
          error={answerError}
          submit={(answers) => enqueue('/answers', { answers })}
        />
      )}
      {run?.step?.type === 'material' && (
        <MaterialViewer
          step={run.step}
          key={run.index}
          clockKey={'svod.clock.' + run.id + '.' + run.index}
          resumed={run.shown}
          reload={() => void init()}
          answerError={answerError}
          send={(action, _last, answers) =>
            enqueue('/events', {
              events: [{ ...action, id: crypto.randomUUID(), seq: ++session.seq }],
              answers,
            })
          }
        />
      )}
    </main>
  );
}
