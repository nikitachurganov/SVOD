const designUpdateStorageKey = (userId: string) => `svod.design-update-seen:v1:${userId}`;
const DESIGN_SEEN_EVENT = 'svod:design-update-seen';

export function hasSeenDesignUpdate(userId: string): boolean {
  try {
    return window.localStorage.getItem(designUpdateStorageKey(userId)) === '1';
  } catch {
    return true;
  }
}

export function rememberDesignUpdate(userId: string): void {
  try {
    window.localStorage.setItem(designUpdateStorageKey(userId), '1');
    window.dispatchEvent(new Event(DESIGN_SEEN_EVENT));
  } catch { /* The notice stays dismissed until reload. */ }
}

export function subscribeToDesignUpdateSeen(onChange: () => void): () => void {
  window.addEventListener(DESIGN_SEEN_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(DESIGN_SEEN_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}
