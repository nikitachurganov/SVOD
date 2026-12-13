import { useState } from 'react';
import { Avatar, Upload } from 'antd';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { DeleteOutlined, LoadingOutlined, UploadOutlined } from '../../shared/ui/materialIcons';
import { deleteMyAvatar, setMyAvatarColor, uploadMyAvatar } from '../../shared/api/profiles.api';
import { IS_CLASSIC } from '../../shared/config/design';
import { FOLDER_COLORS } from '../../shared/lib/folderColors';
import { useAuth } from '../../shared/hooks/auth.hooks';
import { useNotifications } from '../../shared/context/notifications.context';
import { buildDisplayName } from '../../shared/utils/userName';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;
/** Black is what an avatar looks like until a colour is chosen */
const AVATAR_COLORS = [{ key: null, label: 'Чёрный' }, ...FOLDER_COLORS] as const;

/** The server explains the problem in Russian (format, size, storage unavailable); anything else is generic */
const errorDetail = (err: unknown, fallback: string): string => {
  const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === 'string' && /[а-яё]/i.test(detail) ? detail : fallback;
};

/** Profile photo row: what it is and the limits on the left, the photo with its actions on the right */
export const ProfileAvatarCard = () => {
  const { profile, refreshProfile } = useAuth();
  const { notifySuccess } = useNotifications();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayName = profile
    ? buildDisplayName({
        lastName: profile.lastName,
        firstName: profile.firstName,
        middleName: profile.middleName,
      })
    : '';
  const initials = displayName.charAt(0).toUpperCase();

  const run = async (action: () => Promise<unknown>, failure: string, success: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await refreshProfile();
      notifySuccess(success);
    } catch (err) {
      setError(errorDetail(err, failure));
    } finally {
      setBusy(false);
    }
  };

  const handleBeforeUpload = (file: File) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Подходит фото в формате JPEG, PNG или WebP');
    } else if (file.size > MAX_BYTES) {
      setError(`Файл слишком большой: не более ${MAX_BYTES / (1024 * 1024)} МБ`);
    } else {
      void run(() => uploadMyAvatar(file), 'Не удалось загрузить фото. Попробуйте ещё раз', 'Фото обновлено');
    }
    // The file goes through our own request, not antd's
    return false;
  };

  return (
    <div className="profile-page__section">
      {error ? (
        <Alert
          type="error"
          showIcon
          message={error}
          closable
          onClose={() => setError(null)}
          className="profile-page__alert"
        />
      ) : null}

      <div className="profile-page__row">
        <div className="profile-page__row-label">
          <h3 id="profile-photo-title">Фото профиля</h3>
          <p>Нажмите на фото, чтобы загрузить новое. JPEG, PNG или WebP, не более 2 МБ.</p>
        </div>
        <div className="profile-page__row-control profile-page__avatar-control">
          {/* The photo itself is the upload button: the icon appears on hover or focus, a click opens the file picker */}
          <Upload
            accept={ACCEPTED_TYPES.join(',')}
            showUploadList={false}
            beforeUpload={handleBeforeUpload}
            disabled={busy}
          >
            <button
              type="button"
              className={`profile-page__avatar-button${busy ? ' profile-page__avatar-button--busy' : ''}${IS_CLASSIC ? '' : ' profile-page__avatar-button--round'}`}
              aria-label={profile?.avatarUrl ? 'Заменить фото профиля' : 'Загрузить фото профиля'}
              aria-busy={busy}
              disabled={busy}
            >
              <Avatar size={72} shape={IS_CLASSIC ? 'square' : 'circle'} src={profile?.avatarUrl ?? undefined} className="profile-page__avatar" data-folder-color={IS_CLASSIC ? undefined : profile?.avatarColor ?? undefined}>
                {initials}
              </Avatar>
              <span className="profile-page__avatar-overlay" aria-hidden="true">
                {busy ? <LoadingOutlined /> : <UploadOutlined />}
              </span>
            </button>
          </Upload>
          {profile?.avatarUrl ? (
            <Button
              type="text"
              icon={<DeleteOutlined />}
              disabled={busy}
              onClick={() =>
                void run(deleteMyAvatar, 'Не удалось удалить фото. Попробуйте ещё раз', 'Фото удалено')
              }
            >
              Удалить
            </Button>
          ) : null}
        </div>
      </div>

      {IS_CLASSIC ? null : (
        <div className="profile-page__row profile-page__color-row">
          <div className="profile-page__row-label">
            <h3 id="profile-color-title">Цвет аватара</h3>
            <p>Фон аватара с буквой. Коллеги видят его рядом с вашими тестами.</p>
          </div>
          <div className="profile-page__row-control">
            <div className="folder-colors profile-page__colors" role="radiogroup" aria-labelledby="profile-color-title">
              {AVATAR_COLORS.map((item) => {
                const active = (profile?.avatarColor ?? null) === item.key;
                return (
                  <button
                    key={item.key ?? 'default'}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={item.label}
                    title={item.label}
                    data-folder-color={item.key ?? undefined}
                    disabled={busy}
                    className={`folder-colors__swatch${item.key ? '' : ' profile-page__swatch-default'}${active ? ' folder-colors__swatch--active' : ''}`}
                    onClick={() => {
                      if (!active) void run(() => setMyAvatarColor(item.key), 'Не удалось сохранить цвет. Попробуйте ещё раз', 'Цвет аватара изменён');
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
