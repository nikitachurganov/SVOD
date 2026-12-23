import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { PromptInput } from '@/components/ui/prompt-input';
import { useOrganization } from '@/shared/hooks/organization.hooks';
import api from '@/shared/lib/api';
import { message } from '@/screens/model';
import { TestTypePicker } from '@/shared/ui/survey/TestTypePicker';
import './NewTestPage.css';

type Choice = 'survey' | 'click' | 'five' | 'blank';
type Message = { role: 'user' | 'assistant'; content: string; recommendation?: Choice | null };
function Arkady() {
  const gradient = useId();
  const face = useRef<SVGSVGElement>(null);
  const eyes = useRef<SVGGElement>(null);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const reset = () => { if (eyes.current) eyes.current.style.transform = ''; };
    const move = (event: PointerEvent) => {
      if (motion.matches || event.pointerType !== 'mouse') return;
      const bounds = face.current?.getBoundingClientRect();
      if (!bounds) return;
      const dx = event.clientX - (bounds.left + bounds.width / 2);
      const dy = event.clientY - (bounds.top + bounds.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      const amount = Math.min(2.4, distance / 80);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (eyes.current) eyes.current.style.transform = `translate(${dx / distance * amount}px, ${dy / distance * amount}px)`;
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerleave', reset);
    motion.addEventListener('change', reset);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', reset);
      motion.removeEventListener('change', reset);
    };
  }, []);
  return <svg ref={face} viewBox="0 0 80 80" aria-hidden="true" className="research-guide-face">
    <defs><radialGradient id={gradient} cx="30%" cy="20%" r="80%"><stop stopColor="#fff0c9"/><stop offset=".45" stopColor="#ffd487"/><stop offset="1" stopColor="#ff8a22"/></radialGradient></defs>
    <circle cx="40" cy="40" r="38" fill={`url(#${gradient})`}/>
    <g fill="#fff1c647" stroke="#281b1e" strokeWidth="2.3"><circle cx="26" cy="33" r="10"/><circle cx="54" cy="33" r="10"/><path d="M36 33h8" fill="none"/></g>
    <g ref={eyes} fill="#24191c" className="research-guide-eyes"><circle cx="27" cy="34" r="2"/><circle cx="53" cy="34" r="2"/></g>
    <path d="M40 46c-5-5-9 0-14 3-4 3-8 3-11 2 0 7 11 12 25 3 14 9 25 4 25-3-3 1-7 1-11-2-5-3-9-8-14-3Z" fill="#fff2d6"/>
  </svg>;
}

export const NewTestPage = ({ initialAssistantOpen = false }: { initialAssistantOpen?: boolean } = {}) => {
  const [params] = useSearchParams();
  const project = params.get('project');
  const { activeOrganization, canEdit } = useOrganization();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [chatOpen, setChatOpen] = useState(initialAssistantOpen);
  const trigger = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!chatOpen) return;
    inputRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setChatOpen(false); trigger.current?.focus(); }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [chatOpen]);
  useEffect(() => {
    request.current?.abort();
    setMessages([]);
    setInput('');
    setError('');
    setBusy(false);
  }, [activeOrganization?.id]);

  const open = (id: Choice) => {
    const query = new URLSearchParams();
    if (project) query.set('project', project);
    if (id === 'survey') {
      navigate({ pathname: '/surveys/create', search: query.toString() }, {
        state: { surveyBrief: messages.filter(m => m.role === 'user').map(m => m.content).join('\n') },
      });
    } else {
      query.set('template', id);
      navigate({ pathname: '/surveys/new/screens', search: query.toString() });
    }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || busy || !activeOrganization || messages.length >= 11) return;
    const next: Message[] = [...messages, { role: 'user', content: input.trim() }];
    const controller = new AbortController();
    request.current = controller;
    setMessages(next);
    setInput('');
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post<{message: string; recommendation: Choice | null}>('/research/guide', {
        organization_id: activeOrganization.id,
        messages: next.map(({ role, content }) => ({ role, content })),
      }, { signal: controller.signal });
      if (!controller.signal.aborted) setMessages([...next, { role: 'assistant', content: data.message, recommendation: data.recommendation }]);
    } catch (e) {
      if (!controller.signal.aborted) {
        setMessages(messages);
        setInput(next[next.length - 1].content);
        setError(message(e));
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  };
  return (
    <div className="app-dashboard-page sv-ui w-full overflow-y-auto [[data-design=classic]_&]:p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <h1 className="text-xl font-bold tracking-tight text-foreground">Новый тест</h1>
        <TestTypePicker projectId={project || undefined} />
        <div className="research-guide-float">
        {chatOpen && <section id="research-assistant-panel" className="research-guide-panel space-y-4 rounded-xl border border-border bg-card p-5" aria-labelledby="research-assistant">
          <div className="flex items-start justify-between gap-2"><div>
            <h2 id="research-assistant" className="text-base font-semibold">Помогу выбрать исследование</h2>
            <p className="mt-1 text-sm text-muted-foreground">Расскажите, что хотите узнать. Я помогу подобрать подходящий тест.</p>
          </div><button type="button" className="research-guide-close" aria-label="Закрыть помощника" onClick={() => {setChatOpen(false);trigger.current?.focus();}}>×</button></div>
          <div aria-live="polite" className="space-y-3">
            {messages.map((m, i) => <div key={i} className={m.role === 'user' ? 'ml-auto max-w-[85%] rounded-xl bg-selected p-3 text-sm text-on-selected' : 'max-w-[85%] rounded-xl bg-fill p-3 text-sm'}>
              <p className="whitespace-pre-wrap">{m.content}</p>
              {m.recommendation && <Button className="mt-3" size="sm" onClick={() => open(m.recommendation!)}>Открыть конструктор</Button>}
            </div>)}
            {busy && <p role="status" className="text-sm text-muted-foreground">Подбираем исследование…</p>}
          </div>
          <div className="space-y-3">
            <PromptInput inputRef={inputRef} value={input} onChange={setInput} onSubmit={submit} maxLength={2000}
              label="Что вы хотите узнать?"
              placeholder="Например, хочу понять, находят ли люди кнопку оформления заказа"
              disabled={!canEdit || !activeOrganization || messages.length >= 11} loading={busy}/>
            <p className="text-xs text-muted-foreground">Описание отправится внешнему ИИ-сервису. Не включайте персональные данные.</p>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {messages.length >= 11 && <p className="text-sm">Начните новый диалог, чтобы продолжить.</p>}
            {messages.length > 0 && <Button type="button" variant="outline" disabled={busy} onClick={() => {setMessages([]);setError('');}}>Начать заново</Button>}
          </div>
        </section>}
        <button ref={trigger} type="button" className="research-guide-trigger" title={chatOpen ? 'Закрыть помощника' : 'Помогу выбрать исследование'} aria-label={chatOpen ? 'Закрыть помощника' : 'Помощник по выбору исследования'}
          aria-expanded={chatOpen} aria-controls="research-assistant-panel" onClick={() => setChatOpen(!chatOpen)}>
          <Arkady />
        </button>
        </div>
      </div>
    </div>
  );
};
