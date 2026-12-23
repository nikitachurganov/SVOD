import { useState } from 'react';
import { Input as TextInput } from '@/components/ui/input';
import { Form } from '@/components/ui/fields/form';
import { Input } from '@/components/ui/fields/text';
import { Select } from '@/components/ui/fields/select';
import { Table } from '@/components/ui/DataTable';
import { toast } from 'sonner';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { AppButton as Button } from '@/shared/ui/AppButton';
import type { ColumnsType } from '@/components/ui/DataTable';
import { CheckOutlined, CloseOutlined } from '../../shared/ui/materialIcons';
import { approveJoinRequest, rejectJoinRequest } from '../../shared/api/organizations.api';
import { buildDisplayName } from '../../shared/utils/userName';
import type { AssignableRole, JoinRequestResponse } from '../../types/organization';
import { seatOptionsFor } from './participants.utils';
import { TEAM_ACC, TEAM_PREP } from '../../shared/lib/teamWords';
import { IS_CLASSIC } from '../../shared/config/design';

interface Props {
  requests: JoinRequestResponse[];
  loading: boolean;
  /** Called after the owner or an admin approved or rejected a request */
  onDecided: (requestId: string, approved: boolean) => void;
  /** Only the owner can let someone in as an admin */
  canAssignAdmin?: boolean;
}

const apiErrorText = (err: unknown, fallback: string): string => {
  const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === 'string' ? detail : fallback;
};

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Owner or admin: pending requests to join by the link — approve (with editable profile) or reject */
export const JoinRequestsTable = ({ requests, loading, onDecided, canAssignAdmin = true }: Props) => {
  const [approving, setApproving] = useState<JoinRequestResponse | null>(null);
  const [rejecting, setRejecting] = useState<JoinRequestResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [approveForm] = Form.useForm<{
    role_tag?: AssignableRole;
    job_title?: string;
    specialization?: string;
  }>();
  const [rejectReason, setRejectReason] = useState('');

  const openApprove = (row: JoinRequestResponse) => {
    approveForm.setFieldsValue({
      role_tag: 'editor',
      job_title: row.job_title ?? undefined,
      specialization: row.specialization ?? undefined,
    });
    setApproving(row);
  };

  const submitApprove = async (values: {
    role_tag?: AssignableRole;
    job_title?: string;
    specialization?: string;
  }) => {
    if (!approving) return;
    setBusy(true);
    try {
      await approveJoinRequest(approving.id, {
        role_tag: values.role_tag ?? 'editor',
        job_title: values.job_title?.trim() || null,
        specialization: values.specialization?.trim() || null,
      });
      toast.success(`${approving.user ? buildDisplayName(approving.user) : 'Участник'} теперь в ${TEAM_PREP}`);
      onDecided(approving.id, true);
      setApproving(null);
    } catch (err) {
      toast.error(apiErrorText(err, 'Не удалось принять заявку'));
    } finally {
      setBusy(false);
    }
  };

  const submitReject = async () => {
    if (!rejecting) return;
    setBusy(true);
    try {
      await rejectJoinRequest(rejecting.id, rejectReason);
      toast.success('Заявка отклонена');
      onDecided(rejecting.id, false);
      setRejecting(null);
      setRejectReason('');
    } catch (err) {
      toast.error(apiErrorText(err, 'Не удалось отклонить заявку'));
    } finally {
      setBusy(false);
    }
  };

  const columns: ColumnsType<JoinRequestResponse> = [
    {
      title: 'Кто просится',
      key: 'user',
      render: (_, row) => (
        <div>
          <div>{row.user ? buildDisplayName(row.user) : '—'}</div>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--app-text-secondary)' }}>
            {[row.user?.email, row.phone_number].filter(Boolean).join(' · ')}
          </div>
        </div>
      ),
    },
    {
      title: 'О себе',
      key: 'about',
      render: (_, row) => (
        <div style={{ maxWidth: 360 }}>
          {row.job_title ? <div>{row.job_title}</div> : null}
          {row.specialization ? (
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--app-text-secondary)' }}>{row.specialization}</div>
          ) : null}
          {row.message ? (
            <div style={{ fontSize: 'var(--text-xs)', marginTop: 'var(--space-4px)', fontStyle: 'italic' }}>«{row.message}»</div>
          ) : null}
          {!row.job_title && !row.specialization && !row.message ? (
            <span style={{ color: 'var(--app-text-secondary)' }}>—</span>
          ) : null}
        </div>
      ),
    },
    {
      title: 'Подана',
      dataIndex: 'created_at',
      key: 'created_at',
      sorter: (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      render: (value: string) => formatDate(value),
    },
    {
      title: 'Решение',
      key: 'actions',
      width: 230,
      render: (_, row) => (
        <div style={{ display: 'flex', gap: 'var(--space-8px)', flexWrap: 'wrap' }}>
          <Button type="primary" size="small" icon={<CheckOutlined />} onClick={() => openApprove(row)}>
            Принять
          </Button>
          <Button size="small" danger icon={<CloseOutlined />} onClick={() => setRejecting(row)}>
            Отклонить
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <Table<JoinRequestResponse>
        className="app-data-table"
        rowKey="id"
        columns={columns}
        dataSource={requests}
        loading={loading}
        locale={{ emptyText: IS_CLASSIC ? 'Новых заявок нет. Поделитесь ссылкой через «Добавить» → «Пригласить по ссылке».' : 'Новых заявок нет. Ссылку можно создать кнопкой «Пригласить по ссылке».' }}
        pagination={false}
        size="middle"
      />

      <Modal
        open={!!approving}
        title={`Принять ${approving?.user ? buildDisplayName(approving.user) : ''}?`}
        okText={`Принять в ${TEAM_ACC}`}
        cancelText="Отмена"
        confirmLoading={busy}
        onOk={() => approveForm.submit()}
        onCancel={() => !busy && setApproving(null)}
      >
        <p className="text-[var(--app-text-secondary)]" style={{ fontSize: 13 }}>
          При необходимости поправьте должность и специализацию.
        </p>
        <Form form={approveForm} layout="vertical" onFinish={(v) => void submitApprove(v)}>
          <Form.Item name="role_tag" label="Роль" extra="Читатель бесплатный и не занимает место">
            <Select options={seatOptionsFor(canAssignAdmin, null)} />
          </Form.Item>
          <Form.Item name="job_title" label="Должность">
            <TextInput maxLength={300} />
          </Form.Item>
          <Form.Item name="specialization" label="Специализация">
            <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} maxLength={2000} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        open={!!rejecting}
        title="Отклонить заявку?"
        okText="Отклонить"
        cancelText="Отмена"
        okButtonProps={{ danger: true }}
        confirmLoading={busy}
        onOk={() => void submitReject()}
        onCancel={() => !busy && setRejecting(null)}
      >
        <p className="text-[var(--app-text-secondary)]" style={{ fontSize: 13 }}>
          Человек увидит причину и сможет подать заявку снова.
        </p>
        <Input.TextArea
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Причина (необязательно)"
          autoSize={{ minRows: 2, maxRows: 5 }}
          maxLength={2000}
        />
      </Modal>
    </>
  );
};
