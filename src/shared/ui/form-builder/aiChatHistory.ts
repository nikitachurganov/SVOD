import type { ChatEntry } from './AiFormBuilderPanel';

/** The first message of a survey started with AI: it introduces the assistant */
export const createSurveyAiGreeting = (): ChatEntry => ({
  id: crypto.randomUUID(),
  role: 'assistant',
  local: true,
  content:
    'Привет! Я ИИ-конструктор опросов. Расскажите, что хотите выяснить и у кого, — подберу методики и соберу вопросы прямо здесь, в конструкторе. Потом опрос можно доработать сообщениями или вручную.',
});

/** What the chat keeps after the survey is saved: no errors, and an unanswered proposal counts as declined */
export const chatHistoryToKeep = (entries: ChatEntry[]): ChatEntry[] =>
  entries
    .filter((entry) => !entry.isError)
    .map(({ proposal, ...entry }) => (proposal ? { ...entry, decision: 'rejected' as const } : entry));
