import { useEffect, useState } from 'react';
import { AppButton } from '@/shared/ui/AppButton';
import { isExcluded } from '@/shared/analytics/metrika';
import api from '@/shared/lib/api';

async function toggle(enabled: boolean) {
  await api.post('/auth/analytics-exclusion', null, { params: { enabled } });
  if (isExcluded() !== enabled) throw new Error('cookie');
}

export function AnalyticsExclusion({ internal, initial, change = toggle }: {
  internal: boolean; initial?: boolean; change?: (enabled: boolean) => Promise<void>;
}) {
  const [enabled, setEnabled] = useState(initial ?? isExcluded);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (initial !== undefined) return;
    const sync = () => setEnabled(isExcluded());
    window.addEventListener('focus', sync);
    return () => window.removeEventListener('focus', sync);
  }, [initial]);
  if (!internal && !enabled) return null;
  return <section className="profile-page__section">
    <h3 className="profile-page__section-title" aria-live="polite">
      {enabled ? 'Этот браузер исключён из аналитики' : 'Исключение временно отключено'}
    </h3>
    <p className="profile-page__hint">{enabled
      ? 'Исключение останется после выхода и затронет всех, кто пользуется этим профилем браузера. Если его отключить, оно вернётся при следующем входе.'
      : 'До следующего входа сайт учитывает посещения. Действия внутреннего аккаунта по-прежнему исключены.'}</p>
    {internal && <AppButton className="mt-4 max-w-full" loading={busy} onClick={async () => {
      setBusy(true);
      setFailed(false);
      try {
        await change(!enabled);
        setEnabled(!enabled);
      } catch {
        setFailed(true);
      } finally {
        setBusy(false);
      }
    }}>{enabled ? 'Временно отключить' : 'Включить снова'}</AppButton>}
    {failed && <p role="alert">Не удалось изменить настройку. Проверьте доступ к cookie и повторите попытку.</p>}
  </section>;
}
