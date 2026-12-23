/** Shown over whatever is loading while the signed-in person's session cannot be checked */
export const ServerDownNotice = () => (
  <div
    role="status"
    style={{
      position: 'fixed',
      left: '50%',
      bottom: 24,
      transform: 'translateX(-50%)',
      zIndex: 2000,
      width: 'max-content',
      maxWidth: 'calc(100vw - 32px)',
      padding: '10px var(--space-16px)',
      borderRadius: 'var(--app-radius-sm, 12px)',
      background: 'var(--app-surface-elevated, #fff)',
      color: 'var(--app-text, #1f1f1f)',
      boxShadow: '0 4px 24px rgba(0, 0, 0, 0.12)',
      textAlign: 'center',
    }}
  >
    Нет связи с сервером. Пробуем снова…
  </div>
);
