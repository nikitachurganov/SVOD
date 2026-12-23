import { useEffect, useState } from 'react';
import { Loading } from '@/shared/ui/Loading';
import { Checkbox } from '@/components/ui/fields/choices';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { AppModal as Modal } from '@/shared/ui/AppModal';

import { getMethodologyCatalog, type MethodologyCatalog } from '../../api/surveys.api';

const MAX_SELECTED = 3;

export interface MethodologyPickerModalProps {
  open: boolean;
  selectedIds: string[];
  onCancel: () => void;
  onConfirm: (ids: string[]) => void;
}

export const MethodologyPickerModal = ({
  open,
  selectedIds,
  onCancel,
  onConfirm,
}: MethodologyPickerModalProps) => {
  const [catalog, setCatalog] = useState<MethodologyCatalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The parent remounts the modal on every opening, so the initial value is enough
  const [selected, setSelected] = useState<string[]>(selectedIds);

  useEffect(() => {
    if (!open || catalog) return;
    getMethodologyCatalog()
      .then(setCatalog)
      .catch(() => setError('Не удалось загрузить каталог методик.'));
  }, [open, catalog]);

  const toggle = (id: string, checked: boolean) => {
    setSelected((prev) => (checked ? [...prev, id] : prev.filter((x) => x !== id)));
  };

  return (
    <Modal
      open={open}
      title="Набор методик"
      width={640}
      okText="Применить и перестроить"
      cancelText="Отмена"
      okButtonProps={{ disabled: selected.length === 0 }}
      onCancel={onCancel}
      onOk={() => onConfirm(selected)}
    >
      <p style={{ color: 'var(--app-text-secondary)', fontSize: 13, marginTop: 0 }}>
        Выберите до {MAX_SELECTED} методик. ИИ перестроит опрос с их учётом, текущие вопросы
        сохранятся там, где это возможно.
      </p>
      {error && <Alert type="error" message={error} showIcon />}
      {!catalog && !error && <Loading />}
      {catalog && (
        <div style={{ maxHeight: '55vh', overflowY: 'auto' }}>
          {catalog.categories.map((category) => (
            <div key={category.id} style={{ marginBottom: 'var(--space-12px)' }}>
              <div style={{ fontWeight: 600, marginBottom: 'var(--space-4px)' }}>{category.name}</div>
              {catalog.methodologies
                .filter((m) => m.category_id === category.id)
                .map((m) => {
                  const checked = selected.includes(m.id);
                  return (
                    <div key={m.id} style={{ marginBottom: 'var(--space-8px)' }}>
                      <Checkbox
                        checked={checked}
                        disabled={!checked && selected.length >= MAX_SELECTED}
                        onChange={(e) => toggle(m.id, e.target.checked)}
                      >
                        <span style={{ fontWeight: 500 }}>{m.name}</span>
                      </Checkbox>
                      <div
                        style={{
                          marginLeft: 'var(--space-24px)',
                          fontSize: 'var(--text-xs)',
                          color: 'var(--app-text-secondary)',
                        }}
                      >
                        {m.when_to_use}
                      </div>
                    </div>
                  );
                })}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
};
