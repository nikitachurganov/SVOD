import { useState } from 'react';

const storageKey = (surveyId: string) => `survey-ai-consent:${surveyId}`;

export const hasAiConsent = (surveyId: string): boolean => {
  try {
    return window.localStorage.getItem(storageKey(surveyId)) === '1';
  } catch {
    return false;
  }
};

export const rememberAiConsent = (surveyId: string): void => {
  try {
    window.localStorage.setItem(storageKey(surveyId), '1');
  } catch {
    // Without storage the question is simply asked again next time
  }
};

export function useAiConsent(surveyId: string) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const cancel = () => setPending(null);
  return {
    request(action: () => void) {
      if (hasAiConsent(surveyId)) action();
      else setPending(() => action);
    },
    popover: {
      open: pending !== null,
      onCancel: cancel,
      onConfirm() {
        if (!pending) return;
        rememberAiConsent(surveyId);
        cancel();
        pending();
      },
    },
  };
}
