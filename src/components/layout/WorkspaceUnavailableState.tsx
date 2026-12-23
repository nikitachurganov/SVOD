import { useEffect, useState } from 'react';
import { Loading } from '@/shared/ui/Loading';
import { Result } from '@/components/ui/display';
import { AppButton as Button } from '@/shared/ui/AppButton';

const SHOW_ERROR_AFTER_MS = 3000;

/**
 * Standalone surveys service: shown while the first team is not loaded yet.
 * A spinner first (the workspace is usually there within a moment), then an explanation and a retry.
 */
export const WorkspaceUnavailableState = ({ onRetry }: { onRetry: () => void }) => {
  const [failed, setFailed] = useState(false);

  // Armed again after every retry
  useEffect(() => {
    if (failed) return;
    const id = window.setTimeout(() => setFailed(true), SHOW_ERROR_AFTER_MS);
    return () => window.clearTimeout(id);
  }, [failed]);

  if (!failed) {
    return (
      <div className="app-no-org-state">
        <Loading size="large" />
      </div>
    );
  }

  return (
    <div className="app-no-org-state">
      <Result
        status="warning"
        title="Не удалось открыть ваше пространство"
        subTitle="Проверьте подключение к интернету и повторите попытку."
        extra={
          <Button
            type="primary"
            onClick={() => {
              setFailed(false);
              onRetry();
            }}
          >
            Повторить
          </Button>
        }
      />
    </div>
  );
};
