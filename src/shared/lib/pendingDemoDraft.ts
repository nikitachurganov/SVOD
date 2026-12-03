/**
 * The survey built on the landing waits on the server under a token. The link with the token is
 * kept in this browser while the person signs up: confirming the mailbox or signing in again later
 * must not lose the survey, which happens when the router state is the only place the token lives.
 */
const STORAGE_KEY = 'svod.pendingDemoDraft';
// The server keeps an unclaimed draft for a while; a note older than that leads nowhere
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface PendingDemoDraft {
  token: string;
  savedAt: number;
}

export const demoSurveyPath = (token: string): string =>
  `/surveys/from-demo/${encodeURIComponent(token)}`;

export const rememberPendingDemoDraft = (token: string): void => {
  try {
    const note: PendingDemoDraft = { token, savedAt: Date.now() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(note));
  } catch {
    /* storage is closed: the router state still carries the token in the same tab */
  }
};

export const clearPendingDemoDraft = (): void => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* nothing to clear */
  }
};

/** The page that turns the remembered draft into a survey; the note is spent by reading it */
export const takePendingDemoDraftPath = (): string | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    localStorage.removeItem(STORAGE_KEY);
    const note = JSON.parse(raw) as Partial<PendingDemoDraft>;
    if (typeof note.token !== 'string' || !note.token) return null;
    if (typeof note.savedAt !== 'number' || Date.now() - note.savedAt > MAX_AGE_MS) return null;
    return demoSurveyPath(note.token);
  } catch {
    return null;
  }
};
