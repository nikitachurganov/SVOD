import { useState } from 'react';
import { OptionsSelect } from '@/shared/ui/OptionsSelect';
import { Form } from '@/components/ui/fields/form';
import { Radio } from '@/components/ui/fields/choices';
import { AutoGrowInput } from '@/shared/ui/form-builder/AutoGrowInput';
import { toast } from 'sonner';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { adminErrorText, grantAdminPlan } from '../../shared/api/admin.api';
import type { AdminGrantPayload, AdminUserDetail } from '../../types/admin';
import { formatDateTime, personName } from './adminLabels';
import { formatTokens } from '../billing/billingFormat';

interface Props {
  detail: AdminUserDetail;
  onClose: () => void;
  onGranted: (detail: AdminUserDetail) => void;
}

export const GrantPlanModal = ({ detail, onClose, onGranted }: Props) => {
  const teams = detail.teams.filter((team) => team.is_owner);
  const [teamId, setTeamId] = useState(teams.length === 1 ? teams[0].id : undefined);
  const [choice, setChoice] = useState<AdminGrantPayload['plan']>();
  const [term, setTerm] = useState<AdminGrantPayload['term']>('month');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const team = teams.find((item) => item.id === teamId);
  const plan = detail.team_plans.find((item) => item.kind === (team?.plan_code ?? choice));

  const submit = async () => {
    if (!team || !plan || saving) return;
    setSaving(true);
    try {
      const updated = await grantAdminPlan(detail.user.id, {
        organization_id: team.id,
        plan: plan.kind,
        term,
        expected_period_end: team.plan_ends_at,
        note: note.trim() || undefined,
      });
      toast.success(`Тариф ${plan.title} ${team.plan_code ? 'продлён' : 'выдан'} для команды «${team.name}»`);
      onGranted(updated);
    } catch (err) {
      toast.error(adminErrorText(err, 'Не удалось выдать тариф'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={team?.plan_code ? 'Продлить тариф' : 'Выдать тариф'}
      okText={team?.plan_code ? 'Продлить' : 'Выдать'}
      okButtonProps={{ disabled: !team || !plan || saving }}
      cancelText="Отмена"
      confirmLoading={saving}
      onCancel={() => { if (!saving) onClose(); }}
      onOk={() => void submit()}
    >
      <Form layout="vertical" disabled={saving} requiredMark={false}>
        <Form.Item label="Команда" htmlFor="grant-team" extra={`Владелец — ${personName(detail.user) || detail.user.email}`}>
          <OptionsSelect
            disabled={saving}
            id="grant-team"
            placeholder="Выберите команду"
            value={teamId}
            onChange={(id) => { setTeamId(id); setChoice(undefined); }}
            options={teams.map((item) => ({ value: item.id, label: item.name }))}
          />
        </Form.Item>
        <Form.Item label="Тариф" extra={team?.plan_ends_at
          ? `${team.plan_title} действует до ${formatDateTime(team.plan_ends_at)}. Сейчас можно продлить только этот тариф.`
          : undefined}>
          <Radio.Group aria-label="Тариф" value={plan?.kind} onChange={(e) => setChoice(e.target.value as AdminGrantPayload['plan'])}>
            <div className="inline-flex flex-col" style={{ gap: 8 }}>
              {detail.team_plans.map((item) => (
                <Radio key={item.kind} value={item.kind} disabled={!!team?.plan_code && team.plan_code !== item.kind}>
                  <strong>{item.title}</strong> · {formatTokens(item.tokens)} Токенов+ в месяц · до {item.seats} мест
                </Radio>
              ))}
            </div>
          </Radio.Group>
        </Form.Item>
        <Form.Item label="Срок">
          <Radio.Group aria-label="Срок" value={term} onChange={(e) => setTerm(e.target.value as AdminGrantPayload['term'])}>
            <Radio value="month">{detail.team_plans[0].days} дней</Radio>
            <Radio value="year">1 год</Radio>
          </Radio.Group>
        </Form.Item>
        <Form.Item label="Заметка в журнале" htmlFor="grant-note">
          <AutoGrowInput multiline background="white" disabled={saving} id="grant-note" fixedRows={2} maxLength={500} value={note} onChange={setNote} />
        </Form.Item>
        <p style={{ color: 'var(--app-text-secondary)', margin: 0 }}>
          Тариф получит вся команда. Деньги не спишутся.
        </p>
      </Form>
    </Modal>
  );
};
