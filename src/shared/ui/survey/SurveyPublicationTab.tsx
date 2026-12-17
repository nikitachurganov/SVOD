import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Archive, Copy, Download, PauseCircle, PlayCircle } from 'lucide-react';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { buildPublicSurveyUrl, type SurveyDetail } from '../../api/surveys.api';

interface Props {
  survey: SurveyDetail;
  canEdit: boolean;
  busy: boolean;
  totalResponses: number;
  onChangeStatus: (status: 'open' | 'closed') => void;
  onDownloadCsv: () => void;
  onArchive: () => void;
}

/** What the top of the settings says, by the status of the survey: the block that matters now comes first */
const STATUS_INTRO: Record<SurveyDetail['status'], { title: string; text: string }> = {
  draft: {
    title: 'Опрос ещё не опубликован',
    text: 'Ответы пока не принимаются. Проверьте форму в предпросмотре и опубликуйте опрос — после этого появится ссылка для респондентов.',
  },
  open: {
    title: 'Приём ответов открыт',
    text: 'Опрос доступен респондентам по ссылке, регистрация не нужна.',
  },
  closed: {
    title: 'Приём ответов остановлен',
    text: 'Новые ответы по ссылке не принимаются, собранные сохранены. Приём можно открыть снова.',
  },
  archived: {
    title: 'Опрос в архиве',
    text: 'Ответы не принимаются. Собранные данные доступны во вкладках результатов.',
  },
};

/** Survey settings: publication controls reflect the server's real status and structure-lock rules; the data export and the archive live here too. */
export const SurveyPublicationTab = ({ survey, canEdit, busy, totalResponses, onChangeStatus, onDownloadCsv, onArchive }: Props) => {
  const [stopOpen, setStopOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const link = buildPublicSurveyUrl(survey.public_token);
  const { status } = survey;
  const archived = status === 'archived';
  const hasQuestions = survey.questions_count > 0;
  const intro = STATUS_INTRO[status];
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setCopyError(false); }
    catch { setCopyError(true); }
  };

  return (
    <section className="research-publication sv-ui" aria-label="Настройки теста">
      <div className="research-publication__status">
        {/* The action that changes the collection stands beside the status it changes, not below the link */}
        <div className="research-publication__status-head">
          <h2>{intro.title}</h2>
          {canEdit && status === 'open' && (
            <Button variant="destructive" aria-busy={busy} disabled={busy} onClick={() => setStopOpen(true)}><PauseCircle aria-hidden="true" />Остановить приём ответов</Button>
          )}
          {canEdit && status === 'closed' && (
            <Button aria-busy={busy} disabled={busy} onClick={() => onChangeStatus('open')}><PlayCircle aria-hidden="true" />Открыть приём снова</Button>
          )}
        </div>
        <p>
          {intro.text}
          {status === 'open' && survey.closes_at ? ` Сбор запланирован до ${new Date(survey.closes_at).toLocaleString('ru-RU')}.` : ''}
        </p>

        {survey.public_token && (status === 'open' || status === 'closed') && (
          <div className="research-publication__link">
            <label htmlFor="research-public-link">Ссылка для респондентов</label>
            <div>
              <Input id="research-public-link" value={link} readOnly onFocus={(event) => event.target.select()} />
              {/* The same height and corners as the link field beside it */}
              <Button variant="outline" onClick={() => void copy()}><Copy aria-hidden="true" />{copied ? 'Скопировано' : 'Скопировать'}</Button>
            </div>
            {copyError && <p role="alert">Не удалось скопировать. Выделите ссылку и скопируйте вручную.</p>}
          </div>
        )}

        {!survey.public_token ? <p>В диагностическом доступе нельзя менять статус, копировать ссылки и выгружать ответы.</p>
          : !canEdit && !archived && <p>Публикацией управляют владелец и редакторы команды.</p>}
      </div>

      {/* The checklist and the publish button are what a draft needs; an open survey does not repeat them */}
      {status === 'draft' && (
        <div className="research-publication__checklist">
          <h3>Перед публикацией</h3>
          <ul>
            <li>{hasQuestions ? `Вопросов в опросе: ${survey.questions_count}` : 'Добавьте хотя бы один вопрос в конструкторе'}</li>
            <li>{survey.anonymous ? 'Анонимное прохождение' : 'Анонимность отключена'}</li>
            <li>Регистрация респондента не требуется</li>
          </ul>
          {canEdit && (
            <Button aria-busy={busy} disabled={busy || !hasQuestions} onClick={() => onChangeStatus('open')}>Опубликовать опрос</Button>
          )}
        </div>
      )}

      {!archived && (
        <Alert type="warning" showIcon message="Сохраняйте сопоставимость ответов" description="Вопросы можно удалять. Собранные ответы сохранятся. Менять тип вопроса и удалять отдельные варианты ответов нельзя даже после остановки приёма." />
      )}
      <div className="research-publication__checklist">
        <h3>Ответы</h3>
        <p>{totalResponses > 0 ? `Собрано ответов: ${totalResponses}. Выгрузка содержит все ответы в формате CSV.` : 'Ответов пока нет: выгружать нечего.'}</p>
        <Button variant="outline" disabled={!survey.public_token || totalResponses === 0} onClick={onDownloadCsv}><Download aria-hidden="true" />Скачать ответы (CSV)</Button>
      </div>
      {canEdit && !archived && <div className="research-publication__checklist">
        <h3>Архив</h3>
        <p>Опрос уйдёт из списка тестов и перестанет принимать ответы. Собранные данные сохранятся.</p>
        <Button variant="destructive" aria-busy={busy} disabled={busy} onClick={onArchive}><Archive aria-hidden="true" />В архив</Button>
      </div>}
      <AlertDialog open={stopOpen} onOpenChange={setStopOpen}>
        <AlertDialogContent className="sv-ui">
          <AlertDialogHeader><AlertDialogTitle>Остановить приём ответов?</AlertDialogTitle><AlertDialogDescription>Новые ответы по ссылке перестанут приниматься. Собранные данные сохранятся. Приём можно открыть снова.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Продолжить сбор</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => onChangeStatus('closed')}>Остановить приём</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};
