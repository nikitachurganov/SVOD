import { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Icon } from '@iconify/react';
import type { PanelDragData } from '../../types/form-builder.types';

export interface DraggableFieldItemProps {
  fieldKey: string;
  label: string;
  iconName: string | import('lucide-react').LucideIcon;
  iconColor?: string;
  iconBackground?: string;
  onDoubleClickAdd?: (fieldKey: string) => void;
  /** Touch screens: a tap adds the field, there is no dragging out of the panel */
  tapToAdd?: boolean;
  clickToAdd?: boolean;
}

export const DraggableFieldItem = ({
  fieldKey,
  label,
  iconName,
  iconColor,
  iconBackground,
  onDoubleClickAdd,
  tapToAdd = false,
  clickToAdd = false,
}: DraggableFieldItemProps) => {
  const [hovered, setHovered] = useState(false);

  const LocalIcon = typeof iconName === 'string' ? null : iconName;
  const dragData: PanelDragData = { source: 'panel', fieldKey, label };

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `panel-${fieldKey}`,
    data: dragData,
  });

  return (
    <div
      ref={setNodeRef}
      {...(tapToAdd ? { role: 'button', tabIndex: 0 } : { ...listeners, ...attributes })}
      onClick={tapToAdd || clickToAdd ? (event) => {
        if (event.detail <= 1) onDoubleClickAdd?.(fieldKey);
      } : undefined}
      onKeyDown={
        tapToAdd || clickToAdd
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onDoubleClickAdd?.(fieldKey);
              }
            }
          : undefined
      }
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-8px)',
        padding: tapToAdd ? '10px 8px' : '6px 4px',
        minHeight: tapToAdd ? 44 : undefined,
        cursor: tapToAdd ? 'pointer' : isDragging ? 'grabbing' : 'grab',
        borderRadius: 'var(--app-radius-sm)',
        background: isDragging
          ? 'var(--app-highlight)'
          : hovered
            ? 'var(--app-surface-hover)'
            : 'transparent',
        transition: 'background 150ms',
        userSelect: 'none',
        opacity: isDragging ? 0.35 : 1,
        touchAction: tapToAdd ? 'manipulation' : 'none',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onDoubleClick={tapToAdd || clickToAdd ? undefined : () => onDoubleClickAdd?.(fieldKey)}
      title={tapToAdd ? 'Нажмите, чтобы добавить' : clickToAdd ? 'Нажмите или перетащите в форму' : 'Перетащите или дважды кликните, чтобы добавить'}
    >
      <span
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 'var(--size-28)',
          height: 'var(--size-28)',
          background: iconBackground ?? 'var(--app-highlight)',
          borderRadius: 'var(--app-radius-xs)',
          color: iconColor ?? 'var(--app-link)',
          flexShrink: 0,
        }}
      >
        {LocalIcon ? <LocalIcon size={16} /> : <Icon icon={String(iconName)} width={16} height={16} />}
      </span>
      <span style={{ flex: 1, fontSize: 13 }}>{label}</span>
    </div>
  );
};
