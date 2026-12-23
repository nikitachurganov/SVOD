import { useAiConsent } from './aiConsent';
import { AiConsentPopover } from './AiConsentPopover';
import { MessageInput } from '@/components/ui/message-input';
import { ContentBlock, ContentBlockHeader, ContentBlockBody } from '@/components/ui/content-block';
import { IconButton } from '@/components/ui/icon-button';
import { X } from 'lucide-react';
import { Drawer } from '@/components/ui/drawer';
import { Button as UiButton } from '@/components/ui/button';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { CopyOutlined, RobotOutlined } from '../materialIcons';
import { SurveyAiTitle } from './SurveyAiTitle';
import axios from 'axios';

import {
  askSurveyAnalysisChat,
  type CrosstabResult,
  type SurveyAiQuote,
} from '../../api/surveys.api';
import { AiQuotaNote } from '../../../components/billing/AiQuotaNote';
import { useSubscription } from '../../hooks/subscription.hooks';
import { getAiQuota } from '../../lib/aiQuota';
import { billingErrorMessage } from '../../lib/billingErrors';
import { CrosstabView } from './CrosstabView';
import { IS_CLASSIC } from '../../config/design';

/** How long the docked column takes to slide out; the same number is in research-platform.css */
const DOCK_SLIDE_MS = 240;

const EXAMPLE_PROMPTS = [
  'Какие главные выводы по результатам опроса?',
  'Чем различаются ответы разных групп респондентов?',
  'Что чаще всего критикуют в открытых ответах? Приведи цитаты',
];

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  quotes?: SurveyAiQuote[];
  crosstab?: CrosstabResult | null;
  isError?: boolean;
}

const getErrorMessage = (error: unknown): string => {
  const billing = billingErrorMessage(error);
  if (billing) return billing;
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (error.code === 'ECONNABORTED') return 'ИИ отвечает слишком долго. Попробуйте ещё раз.';
  }
  return 'Не удалось получить ответ ИИ. Попробуйте ещё раз.';
};

const SECTION_RE = /^(Факты|Интерпретация|Что можно сделать)(?:\s*\([^)]*\))?:\s*(.*)$/;
const SECTION_COLOR: Record<string, string> = {
  Факты: 'blue',
  Интерпретация: 'gold',
  'Что можно сделать': 'green',
};

/** The model separates facts from guesses and advice; show each part under its own label */
const ReplyText = ({ text }: { text: string }) => (
  <>
    {text
      .split(/\n+/)
      .filter((line) => line.trim())
      .map((line, index) => {
        const match = SECTION_RE.exec(line.trim());
        return match ? (
          <p key={index} style={{ margin: '0 0 var(--space-8px)' }}>
            <Tag tone={statusTone(SECTION_COLOR[match[1]])} style={{ marginInlineEnd: 6 }}>
              {match[1]}
            </Tag>
            {match[2]}
          </p>
        ) : (
          <p key={index} style={{ margin: '0 0 var(--space-8px)' }}>
            {line}
          </p>
        );
      })}
  </>
);

interface SurveyAiChatPanelProps {
  open: boolean;
  onClose: () => void;
  surveyId: string;
  excludeFlagged: boolean;
  /** Starter questions that fit the tab the user is on */
  suggestions?: string[];
  /** Set while there is nothing to analyse (no answers yet): shown instead of the starter questions, sending is off */
  unavailableNote?: string;
  /** Draw the chat as a column of the page layout (no overlay) instead of a Drawer */
  dock?: boolean;
  headerBack?: ReactNode;
  headerStatus?: ReactNode;
  headerActions?: ReactNode;
}

export const SurveyAiChatPanel = ({
  open,
  onClose,
  surveyId,
  excludeFlagged,
  suggestions,
  unavailableNote,
  dock = false,
  headerBack,
  headerStatus,
  headerActions,
}: SurveyAiChatPanelProps) => {
  // Inside the docked glass page --app-bg is transparent, so bubbles need a visible fill
  const bubbleBg = dock ? 'var(--app-surface-elevated)' : 'var(--app-bg)';
  const isMobile = useMediaQuery('(max-width: 767px)');
  const { subscription, team, refresh: refreshSubscription } = useSubscription();
  // No data to analyse works like an exhausted quota: the field stays, sending does not
  const quotaExhausted = getAiQuota(subscription, team).exhausted || Boolean(unavailableNote);
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const consent = useAiConsent(surveyId);
  const [draft, setDraft] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const dockRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // The docked column slides out before it leaves the page, so it stays mounted for the length of that animation
  const [dockShown, setDockShown] = useState(open);
  const [dockClosing, setDockClosing] = useState(false);
  useEffect(() => {
    if (open) {
      setDockShown(true);
      setDockClosing(false);
      return;
    }
    setDockClosing(true);
    const timer = window.setTimeout(() => { setDockShown(false); setDockClosing(false); }, DOCK_SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  // The docked column behaves like a dialog for the keyboard: focus moves into it on opening, Escape
  // closes it (the page then returns focus to the button that opened it)
  useEffect(() => {
    if (!dock || !open) return;
    const frame = requestAnimationFrame(() => {
      dockRef.current?.querySelector<HTMLElement>('textarea:not([disabled]), button.survey-ai-dock__panel-button')?.focus();
    });
    const onKey = (event: KeyboardEvent) => {
      // An open overlay handles its own Escape
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('.sv-modal[data-state="open"]')) onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKey);
    };
  }, [dock, open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [entries, isLoading]);

  const send = (text: string) => {
    const content = text.trim();
    if (!content || isLoading || quotaExhausted) return;
    consent.request(() => void sendWithConsent(content));
  };

  const sendWithConsent = async (content: string) => {
    const userEntry: ChatEntry = { id: crypto.randomUUID(), role: 'user', content };
    const history = [...entries, userEntry];
    setEntries(history);
    setDraft('');
    setIsLoading(true);
    try {
      const response = await askSurveyAnalysisChat(
        surveyId,
        history.filter((e) => !e.isError).map(({ role, content: c }) => ({ role, content: c })),
        excludeFlagged,
      );
      setEntries((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: response.reply,
          quotes: response.quotes,
          crosstab: response.crosstab,
        },
      ]);
    } catch (error) {
      setEntries((prev) => [
        ...prev,
        { id: crypto.randomUUID(), role: 'assistant', content: getErrorMessage(error), isError: true },
      ]);
    } finally {
      setIsLoading(false);
      // The question used one unit of the plan, whether it was answered or refused
      void refreshSubscription();
    }
  };

  // The new design names the helper the same way in the drawer as in the docked column
  const title = IS_CLASSIC ? (
    <span>
      <RobotOutlined style={{ color: 'var(--app-primary)', marginRight: 'var(--space-8px)' }} />
      Спросить ИИ о результатах
    </span>
  ) : <SurveyAiTitle />;

  const composer = (
    <MessageInput
      value={draft}
      onChange={setDraft}
      renderSendButton={button => <AiConsentPopover {...consent.popover}>{button}</AiConsentPopover>}
      onSend={() => void send(draft)}
      label="Вопрос ИИ-помощнику"
      placeholder={dock ? 'Спросите об ответах опроса' : 'Например: почему студенты с 3 курса оценивают хуже?'}
      maxLength={2000}
      disabled={quotaExhausted}
      loading={isLoading}
    />
  );

  const content = (
    <>
      <div
        ref={listRef}
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: 'var(--space-16px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-12px)',
        }}
      >
        {entries.length === 0 && (
          <div style={{ color: 'var(--app-text-secondary)', fontSize: 13, lineHeight: 1.5 }}>
            <p style={{ marginTop: 0 }}>
              Задайте вопрос на естественном языке, например «Почему студенты 3 курса оценивают
              сервис хуже, чем 1 курса?». ИИ сопоставит группы, посчитает различия и найдёт цитаты в
              открытых ответах именно этой группы.
            </p>
            {unavailableNote && <p style={{ margin: 0, color: 'var(--app-text)' }}>{unavailableNote}</p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8px)' }}>
              {(unavailableNote ? [] : suggestions ?? EXAMPLE_PROMPTS).map((prompt) => (
                <UiButton variant="outline" size="sm" className="h-auto min-h-9 justify-start whitespace-normal py-2 text-left"
                  key={prompt}
                  type="button"
                  onClick={() => void send(prompt)}

                >
                  {prompt}
                </UiButton>
              ))}
            </div>
          </div>
        )}

        {entries.map((entry) => {
          const isUser = entry.role === 'user';
          return (
            <div
              key={entry.id}
              style={{
                alignSelf: isUser ? 'flex-end' : 'stretch',
                maxWidth: isUser ? '88%' : '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-8px)',
              }}
            >
              <div
                style={{
                  padding: 'var(--space-8px) var(--space-12px)',
                  borderRadius: 'var(--app-radius-sm, 12px)',
                  fontSize: 13,
                  lineHeight: 1.5,
                  whiteSpace: isUser ? 'pre-wrap' : 'normal',
                  wordBreak: 'break-word',
                  alignSelf: isUser ? 'flex-end' : 'flex-start',
                  background: isUser
                    ? 'var(--app-primary)'
                    : entry.isError
                      ? 'var(--primitive-background-error)'
                      : bubbleBg,
                  color: isUser
                    ? 'var(--primitive-text-on-brand)'
                    : entry.isError
                      ? 'var(--app-text-error)'
                      : 'var(--app-text)',
                }}
              >
                {isUser || entry.isError ? entry.content : <ReplyText text={entry.content} />}
              </div>
              {entry.crosstab && (
                <div
                  style={{
                    border: '1px solid var(--app-border)',
                    borderRadius: 'var(--app-radius-xs, 8px)',
                    padding: 10,
                    background: 'var(--app-surface)',
                  }}
                >
                  <CrosstabView result={entry.crosstab} />
                </div>
              )}
              {entry.quotes?.map((quote, index) => (
                <blockquote
                  key={index}
                  style={{
                    margin: 0,
                    padding: 'var(--space-8px) var(--space-12px)',
                    borderLeft: '3px solid var(--app-primary)',
                    background: bubbleBg,
                    borderRadius: 'var(--radius-xs, 4px)',
                    fontSize: 13,
                    lineHeight: 1.5,
                  }}
                >
                  «{quote.text}»
                  <div style={{ marginTop: 'var(--space-4px)', fontSize: 'var(--text-xs)', color: 'var(--app-text-secondary)' }}>
                    — ответ на вопрос «{quote.question}»
                  </div>
                </blockquote>
              ))}
            </div>
          );
        })}

        {isLoading && (
          <div
            style={{
              alignSelf: 'flex-start',
              padding: 'var(--space-8px) var(--space-12px)',
              borderRadius: 'var(--app-radius-sm, 12px)',
              background: bubbleBg,
              color: 'var(--app-text-secondary)',
              fontSize: 13,
            }}
          >
            Анализирую ответы…
          </div>
        )}
      </div>

      <AiQuotaNote className="ai-quota-note" />

      <div className="shrink-0 p-3">
        {composer}
      </div>
    </>
  );

  if (dock) {
    // The chat state lives in this component, so closing the column keeps the conversation
    // (the classic design has no slide animation, so it closes at once)
    if (!open && !(dockShown && !IS_CLASSIC)) return null;
    return (
      <ContentBlock as="aside" ref={dockRef} className={`survey-ai-dock${dockClosing && !open ? ' survey-ai-dock--closing' : ''}`} aria-label="ИИ-помощник">
        <ContentBlockHeader className="survey-ai-dock__head">
          {headerBack && <div className="survey-ai-dock__back">{headerBack}</div>}
          <div className="survey-ai-dock__title-row">
            <span className="survey-ai-dock__title"><SurveyAiTitle /></span>
            {headerStatus}
            {headerActions}
            {/* A cross in the new design (like the other icon buttons of the header); the classic one keeps the word */}
            {IS_CLASSIC
              ? <Button className="survey-ai-dock__panel-button" aria-label="Закрыть ИИ-помощника" onClick={onClose}>Закрыть</Button>
              : <IconButton variant="outline" size="sm" className="survey-ai-dock__panel-button" aria-label="Закрыть ИИ-помощника" title="Закрыть" onClick={onClose}><X aria-hidden="true" /></IconButton>}
          </div>
        </ContentBlockHeader>

        <ContentBlockBody className="ag-feed" ref={listRef}>
          {entries.length === 0 && (
            <div className="ag-intro">
              <h2>{unavailableNote ? 'Анализ пока недоступен' : 'Что вы хотите узнать?'}</h2>
              {unavailableNote && <p>{unavailableNote}</p>}
              <div className="ag-chips">
                {(unavailableNote ? [] : suggestions ?? EXAMPLE_PROMPTS).map((prompt) => (
                  <UiButton variant="secondary" size="sm" key={prompt} type="button" className="h-auto min-h-9 justify-start whitespace-normal py-2 text-left" onClick={() => void send(prompt)}>
                    {prompt}
                  </UiButton>
                ))}
              </div>
            </div>
          )}

          {entries.map((entry) =>
            entry.role === 'user' ? (
              <div key={entry.id} className="ag-msg ag-msg--user">
                <div className="ag-bubble">{entry.content}</div>
              </div>
            ) : (
              <div key={entry.id} className={entry.isError ? 'ag-msg ag-msg--error' : 'ag-msg'}>
                <div className="ag-text">
                  {entry.isError ? entry.content : <ReplyText text={entry.content} />}
                </div>
                {entry.crosstab && (
                  <div className="ag-block">
                    <CrosstabView result={entry.crosstab} />
                  </div>
                )}
                {entry.quotes?.map((quote, index) => (
                  <blockquote key={index} className="ag-quote">
                    «{quote.text}»
                    <span>— ответ на вопрос «{quote.question}»</span>
                  </blockquote>
                ))}
                {!entry.isError && (
                  <div className="ag-actions">
                    <Button
                      type="text"
                      size="small"
                      icon={<CopyOutlined />}
                      aria-label="Копировать ответ"
                      onClick={() => void navigator.clipboard?.writeText(entry.content)}
                    />
                  </div>
                )}
              </div>
            ),
          )}

          {isLoading && (
            <div className="ag-msg ag-working">
              <span className="ag-spin" />
              Работаю…
            </div>
          )}
        </ContentBlockBody>

        <div className="ag-composer-wrap">{composer}</div>
      </ContentBlock>
    );
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      size={isMobile ? '100%' : 460}
      title={title}
      bodyStyle={{ padding: 0, display: 'flex', flexDirection: 'column' }}
    >
      {content}
    </Drawer>
  );
};
