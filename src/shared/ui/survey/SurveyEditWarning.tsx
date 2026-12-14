import { AppButton } from '../AppButton';
import { AppModal } from '../AppModal';

type Props = { open: boolean; onClose: () => void; onEdit: () => void };

export const SurveyEditWarning = ({ open, onClose, onEdit }: Props) => (
  <AppModal
    open={open}
    title="Что можно менять в опросе с ответами?"
    onCancel={onClose}
    footer={
      <div className="flex flex-wrap justify-start gap-2">
        <AppButton type="primary" onClick={() => { onClose(); onEdit(); }}>Открыть редактор</AppButton>
        <AppButton onClick={onClose}>Отмена</AppButton>
      </div>
    }
  >
    <p style={{ marginTop: 0 }}>
      Можно добавлять и удалять вопросы, менять формулировки и добавлять варианты ответов.
      Нельзя менять тип вопроса или удалять отдельные варианты.
    </p>
    <p style={{ marginBottom: 0 }}>Ответы на удалённые вопросы сохранятся.</p>
  </AppModal>
);
