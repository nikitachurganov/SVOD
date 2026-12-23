import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { QRCodeCanvas } from 'qrcode.react';
import './ShareSurveyModal.css';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { CheckOutlined, CopyOutlined, DownloadOutlined, ExportOutlined } from '../materialIcons';
import { IS_CLASSIC } from '../../config/design';

import { buildPublicSurveyUrl, type SurveyStatus } from '../../api/surveys.api';

interface ShareSurveyModalProps {
  open: boolean;
  onClose: () => void;
  publicToken: string;
  status: SurveyStatus;
  /** Offered while the survey is a draft; leave out when this person cannot publish it */
  onPublish?: () => void;
  /** Why a draft cannot be published from here (no rights, no questions): shown instead of the button */
  publishUnavailable?: string;
  /** Replaces the default note of a stopped survey, e.g. to name where the collection is reopened */
  closedNote?: string;
  publishing?: boolean;
}

const STATUS_NOTE: Partial<Record<SurveyStatus, { type: 'warning' | 'info'; text: string }>> = {
  closed: {
    type: 'info',
    text: 'Приём ответов остановлен: чтобы снова принимать ответы, нажмите «Открыть снова».',
  },
  archived: { type: 'info', text: 'Опрос в архиве: ответы по ссылке не принимаются.' },
};

/** The invitation is made only while the link works; otherwise the note below says why it does not */
const INTRO: Record<SurveyStatus, string> = {
  open: 'Отправьте эту ссылку респондентам — регистрация не нужна.',
  draft: 'Чтобы поделиться опросом, его нужно опубликовать. После публикации здесь появится ссылка для респондентов.',
  closed: 'Ссылка для респондентов осталась прежней, но новые ответы по ней не принимаются.',
  archived: 'Ссылка для респондентов осталась прежней, но опрос в архиве.',
};

/** The one place to get the respondent link: copy it and see whether it accepts answers */
export const ShareSurveyModal = ({
  open,
  onClose,
  publicToken,
  status,
  onPublish,
  publishUnavailable,
  closedNote,
  publishing = false,
}: ShareSurveyModalProps) => {
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  const qrPrintRef = useRef<HTMLDivElement>(null);
  const link = buildPublicSurveyUrl(publicToken);
  const note = status === 'closed' && closedNote ? { type: 'info' as const, text: closedNote } : STATUS_NOTE[status];
  const isDraft = status === 'draft';

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(link);
      setCopied('done');
    } catch {
      // The async clipboard API needs a secure context and permission; fall back to selecting
      // the field and the legacy copy command
      inputRef.current?.select();
      setCopied(document.execCommand('copy') ? 'done' : 'failed');
    }
    timer.current = window.setTimeout(() => setCopied('idle'), 2500);
  };

  // The file is drawn from a large hidden copy of the code, so it stays sharp on a printed flyer
  const downloadQr = () => {
    const canvas = qrPrintRef.current?.querySelector('canvas');
    if (!canvas) return;
    // A white quiet zone around the code: scanners need it, and a flyer may be any colour
    const pad = Math.round(canvas.width * 0.08);
    const file = document.createElement('canvas');
    file.width = canvas.width + pad * 2;
    file.height = canvas.height + pad * 2;
    const context = file.getContext('2d');
    if (!context) return;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, file.width, file.height);
    context.drawImage(canvas, pad, pad);
    const anchor = document.createElement('a');
    anchor.href = file.toDataURL('image/png');
    anchor.download = 'qr-opros.png';
    anchor.click();
  };
  // The new design shows the QR code and lines the copy button up with the 40px field
  const showQr = !IS_CLASSIC && status === 'open';

  return (
    <Modal
      open={open}
      rootClassName="tour-share-modal"
      onCancel={onClose}
      title="Поделиться опросом"
      footer={
        status === 'open' ? (
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <Button icon={<ExportOutlined />} href={link} target="_blank" rel="noopener noreferrer">
              Открыть как респондент
            </Button>
          </div>
        ) : null
      }
    >
      <p style={{ margin: '0 0 var(--space-12px)' }}>{INTRO[status]}</p>
      {isDraft ? (
        onPublish ? (
          <Button type="primary" loading={publishing} onClick={onPublish}>
            Опубликовать опрос
          </Button>
        ) : publishUnavailable ? (
          <Alert type="info" showIcon message={publishUnavailable} />
        ) : null
      ) : (
        <>
      <div style={{ display: 'flex', gap: 'var(--space-8px)', flexWrap: 'wrap', alignItems: 'center' }}>
        <Input
          style={{ flex: '1 1 220px', minWidth: 0 }}
          ref={inputRef}
          value={link}
          readOnly
          aria-label="Ссылка на опрос"
          onFocus={(e) => e.target.select()}
        />
        <Button
          type="primary"
          style={{ flex: '0 0 auto' }}
          icon={copied === 'done' ? <CheckOutlined /> : <CopyOutlined />}
          onClick={() => void copy()}
        >
          {copied === 'done' ? 'Скопировано' : 'Скопировать ссылку'}
        </Button>
      </div>
      {/* Takes room only while it has something to say, so the dialog has no empty line before its footer */}
      <div role="status" style={{ margin: copied === 'idle' ? 0 : '8px 0 0', fontSize: 13 }}>
        {copied === 'done' && <span style={{ color: 'var(--app-success, #389e0d)' }}>Ссылка скопирована</span>}
        {copied === 'failed' && (
          <span style={{ color: 'var(--app-text-error, #cf1322)' }}>
            Не удалось скопировать — выделите ссылку и скопируйте вручную
          </span>
        )}
      </div>
      {showQr && (
        <div className="share-survey__qr">
          {/* Black on white whatever the theme: phone cameras read it reliably */}
          <QRCodeCanvas value={link} size={136} fgColor="#000000" bgColor="#ffffff" level="M" className="share-survey__qr-code" />
          <div className="share-survey__qr-text">
            <p>QR-код ведёт на эту же ссылку. Покажите его на экране или напечатайте на листовке.</p>
            <Button icon={<DownloadOutlined />} onClick={downloadQr}>Скачать PNG</Button>
          </div>
          <div ref={qrPrintRef} hidden>
            <QRCodeCanvas value={link} size={1024} fgColor="#000000" bgColor="#ffffff" level="M" />
          </div>
        </div>
      )}
        </>
      )}

      {note && (
        <Alert
          type={note.type}
          showIcon
          message={note.text}
        />
      )}

    </Modal>
  );
};
