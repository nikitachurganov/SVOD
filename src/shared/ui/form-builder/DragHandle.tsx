import { HolderOutlined } from '../materialIcons';

interface DragHandleProps {
  dragProps: React.HTMLAttributes<HTMLDivElement>;
  activatorRef?: React.Ref<HTMLDivElement>;
}

export const DragHandle = ({ dragProps, activatorRef }: DragHandleProps) => {
  return (
    <div
      {...dragProps}
      ref={activatorRef}
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: 24,
        cursor: 'grab',
        color: 'var(--app-text-placeholder)',
        transition: 'color 150ms',
        touchAction: 'none',
        userSelect: 'none',
      }}
      aria-label={dragProps['aria-label'] ?? 'Перетащите для перемещения поля'}
      title="Перетащите для перемещения"
    >
      <HolderOutlined style={{ fontSize: 'var(--text-lg)', transform: 'rotate(90deg)' }} />
    </div>
  );
};
