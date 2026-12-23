import {SupportContact} from '@/components/support/Refund'
import { useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input as TextInput } from '@/components/ui/input';
import { Form } from '@/components/ui/fields/form';
import { Input } from '@/components/ui/fields/text';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { DeleteOutlined } from '../shared/ui/materialIcons';
import { changeMyPassword, deleteMyAccount } from '../shared/api/auth.api';
import { updateMyProfile } from '../shared/api/profiles.api';
import { MCP_PROFILE_TAB } from '../shared/config/mcp';
import { useAuth } from '../shared/hooks/auth.hooks';
import { useNotifications } from '../shared/context/notifications.context';
import { passwordRules, requiredRule } from '../shared/utils/formRules';
import { personNameRule } from '../shared/utils/personName';
import { AnalyticsExclusion } from '../components/profile/AnalyticsExclusion';
import { ProfileAvatarCard } from '../components/profile/ProfileAvatarCard';
import { McpConnections } from '../components/organization/McpConnections';
import { ProfileAiTab } from '../components/profile/ProfileAiTab';
import { ProfileSubscriptionTab } from '../components/profile/ProfileSubscriptionTab';
import './ProfilePage.css';

interface NameFormValues {
  lastName: string;
  firstName: string;
}

interface PasswordFormValues {
  currentPassword: string;
  newPassword: string;
  newPasswordConfirm: string;
}

interface DeleteAccountFormValues {
  password: string;
}

const NAME_MAX_LENGTH = 100;

const SECTIONS = [
  { key: 'profile', label: 'Профиль' },
  { key: 'security', label: 'Безопасность' },
  { key: 'ai', label: 'ИИ' },
  { key: MCP_PROFILE_TAB, label: 'Интеграции' },
  { key: 'subscription', label: 'Подписка' },
];

const DEFAULT_SECTION = 'profile';

/** The server explains the problem in Russian (wrong current password, too many attempts); anything else is generic */
const errorDetail = (err: unknown, fallback: string): string => {
  const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === 'string' && /[а-яё]/i.test(detail) ? detail : fallback;
};

const nameRules = (label: string) => [
  requiredRule(`Укажите ${label}`),
  { min: 2, message: 'Не менее 2 символов' },
  { max: NAME_MAX_LENGTH, message: `Не более ${NAME_MAX_LENGTH} символов` },
  personNameRule,
];

export const ProfilePage = () => {
  const { profile, user, refreshProfile, signOut } = useAuth();
  const { notifySuccess } = useNotifications();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTabRef = useRef<HTMLButtonElement>(null);

  // The section lives in the address (?tab=security), so it can be linked to
  const requested = searchParams.get('tab');
  const activeSection = SECTIONS.find((section) => section.key === requested)?.key ?? DEFAULT_SECTION;

  useLayoutEffect(() => {
    const tab = activeTabRef.current;
    const list = tab?.parentElement;
    if (!tab || !list) return;
    const left = tab.offsetLeft;
    const right = left + tab.offsetWidth;
    // Keep deep links and keyboard navigation visible without moving the page itself.
    if (left < list.scrollLeft) list.scrollLeft = left;
    else if (right > list.scrollLeft + list.clientWidth) list.scrollLeft = right - list.clientWidth;
  }, [activeSection]);

  const [passwordForm] = Form.useForm<PasswordFormValues>();
  const [deleteForm] = Form.useForm<DeleteAccountFormValues>();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [nameSaving, setNameSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const email = profile?.email ?? user?.email ?? '';

  const closeDeleteDialog = () => {
    setDeleteOpen(false);
    setDeleteError(null);
    deleteForm.resetFields();
  };

  const handleDeleteAccount = async (values: DeleteAccountFormValues) => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteMyAccount(values.password);
    } catch (err) {
      setDeleteError(errorDetail(err, 'Не удалось удалить аккаунт. Попробуйте ещё раз'));
      setDeleting(false);
      return;
    }
    // The account is gone: drop the token and let the app return to the sign-in page
    await signOut();
  };

  const handleSaveName = async (values: NameFormValues) => {
    setNameSaving(true);
    setNameError(null);
    try {
      await updateMyProfile({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
      });
      await refreshProfile();
      notifySuccess('Данные сохранены');
    } catch (err) {
      setNameError(errorDetail(err, 'Не удалось сохранить данные. Попробуйте ещё раз'));
    } finally {
      setNameSaving(false);
    }
  };

  const handleChangePassword = async (values: PasswordFormValues) => {
    setPasswordSaving(true);
    setPasswordError(null);
    try {
      await changeMyPassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      passwordForm.resetFields();
      notifySuccess('Пароль изменён', 'Используйте новый пароль при следующем входе');
    } catch (err) {
      setPasswordError(errorDetail(err, 'Не удалось изменить пароль. Попробуйте ещё раз'));
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="profile-page">
      <h2 className="profile-page__title">Профиль</h2>

      <Tabs
        className="profile-page__layout gap-4 min-[761px]:gap-6"
        value={activeSection}
        onValueChange={(tab) => setSearchParams({ tab }, { replace: true, preventScrollReset: true })}
      >
        <TabsList variant="line" className="max-[760px]:gap-4" aria-label="Разделы профиля">
          {SECTIONS.map((section) => (
            <TabsTrigger
              key={section.key}
              value={section.key}
              ref={section.key === activeSection ? activeTabRef : undefined}
              className="min-h-11 shrink-0"
            >
              {section.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="profile-page__content">
          <TabsContent value="profile" className="profile-page__panel focus-visible:ring-2 focus-visible:ring-ring/50">
            <ProfileAvatarCard />
            <AnalyticsExclusion internal={!!profile?.isInternal} />

            <div className="profile-page__section">
              <h3 className="profile-page__section-title">Личные данные</h3>

              {nameError ? (
                <Alert
                  type="error"
                  showIcon
                  message={nameError}
                  closable
                  onClose={() => setNameError(null)}
                  className="profile-page__alert"
                />
              ) : null}

              {/* Keyed by the saved name: the fields refill from the server once the profile is loaded or saved */}
              <Form<NameFormValues>
                key={`${profile?.lastName}|${profile?.firstName}`}
                layout="vertical"
                requiredMark={false}
                initialValues={{
                  lastName: profile?.lastName ?? '',
                  firstName: profile?.firstName ?? '',
                }}
                onFinish={(values) => void handleSaveName(values)}
                className="profile-page__form"
              >
                <div className="profile-page__fields">
                  <Form.Item name="lastName" label="Фамилия" rules={nameRules('фамилию')}>
                    <TextInput autoComplete="family-name" maxLength={NAME_MAX_LENGTH} />
                  </Form.Item>
                  <Form.Item name="firstName" label="Имя" rules={nameRules('имя')}>
                    <TextInput autoComplete="given-name" maxLength={NAME_MAX_LENGTH} />
                  </Form.Item>
                </div>
                <Button type="primary" htmlType="submit" loading={nameSaving}>
                  Сохранить
                </Button>
              </Form>
            </div>

            <div className="profile-page__section">
              <h3 className="profile-page__section-title">Почта</h3>
              <div className="profile-page__value">
                <span className="profile-page__value-text">{email}</span>
                {profile?.emailVerificationAvailable ? (
                  <span
                    className={`profile-page__status${profile.emailVerified ? ' profile-page__status--ok' : ' profile-page__status--warn'}`}
                  >
                    {profile.emailVerified ? 'Подтверждена' : 'Не подтверждена'}
                  </span>
                ) : null}
              </div>
              {profile?.emailVerificationAvailable && !profile.emailVerified ? (
                <p className="profile-page__hint">Ссылка для подтверждения отправлена в письме.</p>
              ) : null}
            </div>

            <SupportContact/>
            <section className="profile-page__section profile-page__section--danger" aria-labelledby="profile-delete-title">
              <div className="profile-page__row-label">
                <h3 id="profile-delete-title">Удаление аккаунта</h3>
                <p id="profile-delete-description">
                  Аккаунт и все ваши данные будут удалены без возможности восстановления: личное
                  пространство, опросы с ответами и файлы.
                </p>
              </div>
              <Button
                danger
                icon={<DeleteOutlined />}
                aria-describedby="profile-delete-description"
                onClick={() => setDeleteOpen(true)}
              >
                Удалить аккаунт
              </Button>
            </section>
          </TabsContent>

          <TabsContent value="security" className="profile-page__panel focus-visible:ring-2 focus-visible:ring-ring/50">
            <div className="profile-page__section">
              <h3 className="profile-page__section-title">Смена пароля</h3>

              {passwordError ? (
                <Alert
                  type="error"
                  showIcon
                  message={passwordError}
                  closable
                  onClose={() => setPasswordError(null)}
                  className="profile-page__alert"
                />
              ) : null}

              <Form
                form={passwordForm}
                layout="vertical"
                requiredMark={false}
                onFinish={(values) => void handleChangePassword(values)}
                className="profile-page__form"
              >
                <Form.Item
                  name="currentPassword"
                  label="Текущий пароль"
                  rules={[requiredRule('Введите текущий пароль')]}
                >
                  <Input.Password autoComplete="current-password" />
                </Form.Item>
                <div className="profile-page__fields">
                  <Form.Item name="newPassword" label="Новый пароль" rules={passwordRules()} hasFeedback>
                    <Input.Password autoComplete="new-password" placeholder="Не менее 8 символов" />
                  </Form.Item>
                  <Form.Item
                    name="newPasswordConfirm"
                    label="Повторите новый пароль"
                    dependencies={['newPassword']}
                    hasFeedback
                    rules={[
                      requiredRule('Повторите новый пароль'),
                      ({ getFieldValue }) => ({
                        validator(_, value) {
                          if (!value || getFieldValue('newPassword') === value) return Promise.resolve();
                          return Promise.reject(new Error('Пароли не совпадают'));
                        },
                      }),
                    ]}
                  >
                    <Input.Password autoComplete="new-password" />
                  </Form.Item>
                </div>
                <Button type="primary" htmlType="submit" loading={passwordSaving}>
                  Изменить пароль
                </Button>
              </Form>
            </div>
          </TabsContent>

          <TabsContent value="ai" className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring/50">
            <ProfileAiTab />
          </TabsContent>
          <TabsContent value={MCP_PROFILE_TAB} className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring/50">
            <McpConnections />
          </TabsContent>
          <TabsContent value="subscription" className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring/50">
            <ProfileSubscriptionTab />
          </TabsContent>
        </div>
      </Tabs>

      <Modal
        open={deleteOpen}
        title="Удалить аккаунт навсегда?"
        okText="Удалить навсегда"
        okButtonProps={{ danger: true, loading: deleting }}
        cancelText="Отмена"
        cancelButtonProps={{ disabled: deleting }}
        onOk={() => deleteForm.submit()}
        onCancel={closeDeleteDialog}
        maskClosable={!deleting}
        closable={!deleting}
      >
        <p>Это действие нельзя отменить. Для подтверждения введите ваш пароль.</p>
        {deleteError ? (
          <Alert type="error" showIcon message={deleteError} className="profile-page__alert" />
        ) : null}
        <Form
          form={deleteForm}
          layout="vertical"
          requiredMark={false}
          onFinish={(values) => void handleDeleteAccount(values)}
        >
          <Form.Item name="password" label="Пароль" rules={[requiredRule('Введите пароль')]}>
            <Input.Password autoComplete="current-password" autoFocus />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
