import { testPath } from '../../utils/testPath';
import { useRef, useState } from 'react';
import { Archive, Eye, FileText, FolderInput, MoreHorizontal, Pencil } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { archiveSurvey, moveSurveyToProject, type SurveyListItem } from '../../api/surveys.api';
import { useOrganization } from '../../hooks/organization.hooks';
import { useAuth } from '../../hooks/auth.hooks';
import { ResearchRow, ResearchRowActions } from './ResearchRow';
import { useNotifications } from '../../context/notifications.context';
import type { ResearchLocationState } from '../../utils/researchNavigation';
import { MoveSurveyModal } from './MoveSurveyModal';
import { SURVEY_STATUS_LABEL } from '../../../pages/surveyStatus';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Menu, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';

interface Props {
  surveys: SurveyListItem[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  variant?: 'table' | 'rows';
  showProject?: boolean;
  sourceTitle?: string;
}

export const ResearchList = ({ surveys, loading, failed, onRetry, variant = 'table', showProject = false, sourceTitle }: Props) => {
  const { activeOrganization, canEdit } = useOrganization();
  // Only one's own photo is known: the list carries the authors' names and avatar colours
  const { profile, user } = useAuth();
  const { notifyError, notifySuccess } = useNotifications();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const navigationState: ResearchLocationState = { researchList: { pathname, search, title: sourceTitle } };
  const [archiving, setArchiving] = useState<SurveyListItem | null>(null);
  const [moving, setMoving] = useState<SurveyListItem | null>(null);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const [archiveError, setArchiveError] = useState(false);
  const archive = async () => {
    if (!archiving || saving.current || !canEdit) return;
    saving.current = true;
    setBusy(true);
    try {
      await archiveSurvey(archiving.id);
      setArchiving(null);
      notifySuccess('Тест в архиве');
    } catch { setArchiveError(true); }
    finally { saving.current = false; setBusy(false); }
  };

  if (loading) return <div role="status" aria-label="Загрузка тестов" className="app-research-state space-y-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-2/3" /></div>;
  if (failed) return <div role="alert" className="app-research-state flex items-center justify-between gap-3 rounded-xl border border-destructive/40 p-4 text-sm text-destructive"><span>Не удалось загрузить тесты</span><Button variant="outline" size="sm" onClick={onRetry}>Повторить</Button></div>;
  if (!surveys.length) return <p className="app-research-state py-10 text-center text-sm text-muted-foreground">Тестов пока нет или они не соответствуют фильтрам</p>;

  const actions = (survey: SurveyListItem, inRow = false) => <Menu
    trigger={inRow
      ? <ResearchRowActions aria-label={`Действия с тестом «${survey.name}»`} />
      : <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Действия с тестом «${survey.name}»`}><MoreHorizontal className="size-4" /></Button>}
  >
    <DropdownMenuItem icon={Eye} onSelect={() => navigate(testPath(survey), { state: navigationState })}>
      Открыть
    </DropdownMenuItem>
    {canEdit && survey.status !== 'archived' && (
      <DropdownMenuItem icon={Pencil} onSelect={() => navigate(testPath(survey, true), { state: navigationState })}>
        Редактировать
      </DropdownMenuItem>
    )}
    {canEdit && survey.kind !== 'screens' && (
      <DropdownMenuItem icon={FolderInput} onSelect={() => setMoving(survey)}>
        Переместить в проект
      </DropdownMenuItem>
    )}
    {canEdit && survey.kind !== 'screens' && survey.status !== 'archived' && (
      <>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" icon={Archive} onSelect={() => { setArchiveError(false); setArchiving(survey); }}>
          Архивировать
        </DropdownMenuItem>
      </>
    )}
  </Menu>;

  return <>
    {variant === 'rows' ? <ul className="app-research-rows my-0 grid list-none p-0" aria-label="Тесты">{surveys.map((survey) => {
      const author = survey.author ? [survey.author.last_name, survey.author.first_name].filter(Boolean).join(' ') : 'Автор неизвестен';
      const projectName = survey.project_name?.trim() || 'Без проекта';
      // One's own avatar comes from the profile, so a new colour shows at once
      const mine = !!survey.author && survey.author.id === user?.id;
      return <ResearchRow
        key={survey.id}
        name={survey.name}
        to={testPath(survey)}
        navigationState={navigationState}
        author={{
          name: survey.author ? author : '',
          color: mine ? profile?.avatarColor : survey.author?.avatar_color,
          picture: mine ? profile?.avatarUrl : undefined,
          label: `Автор: ${author}`,
        }}
        status={survey.status}
        responseCount={survey.responses_count}
        kind={survey.kind}
        projectName={projectName}
        showProject={showProject}
        actions={actions(survey, true)}
      />;
    })}</ul> : <div className={`app-research-table-wrap app-research-table-wrap--${variant}`}>
      <table className="app-research-table" aria-label="Тесты">
        <thead><tr>{['Название теста', 'Статус', 'Проект', 'Ответы', 'Создатель'].map((label) => <th key={label} scope="col">{label}</th>)}<th scope="col"><span className="sr-only">Действия</span></th></tr></thead>
        <tbody>{surveys.map((survey) => {
          // «Фамилия Имя»; the initials follow the same order
          const author = survey.author ? [survey.author.last_name, survey.author.first_name].filter(Boolean).join(' ') : 'Автор неизвестен';
          const initials = survey.author ? `${survey.author.last_name?.[0] ?? ''}${survey.author.first_name?.[0] ?? ''}` : '?';
          return <tr key={survey.id}>
            <td data-label="Название"><div className="app-research-name"><Link to={testPath(survey)} state={navigationState}>{survey.name}</Link><span className="app-research-icon" aria-hidden="true" title={survey.kind === 'screens' ? 'Экраны' : 'Опрос'}>{survey.kind === 'screens' ? 'Экраны' : <FileText className="size-3.5" />}</span></div></td>
            <td data-label="Статус"><span className={`app-research-status app-research-status--${survey.status}`}>{SURVEY_STATUS_LABEL[survey.status]}</span></td>
            <td data-label="Проект"><Link to={`/surveys/projects/${survey.project_id}`}>{survey.project_name}</Link></td>
            <td data-label="Ответы">{survey.kind === 'screens' ? `Завершённые ${survey.completed} · Незавершённые ${survey.unfinished}` : survey.responses_count}</td>
            <td data-label="Создатель"><span className="app-research-author" title={author}><span aria-hidden="true">{initials}</span><span>{author}</span></span></td>
            <td data-label="Действия">{actions(survey)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
    <AlertDialog open={!!archiving} onOpenChange={(next) => { if (!next && !busy) setArchiving(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Архивировать тест?</AlertDialogTitle>
          <AlertDialogDescription className="break-words">«{archiving?.name}» будет перенесено в архив. Сбор ответов прекратится; существующие ответы сохранятся.</AlertDialogDescription>
        </AlertDialogHeader>
        {archiveError && <div role="alert" className="rounded-lg border border-destructive/40 p-3 text-xs text-destructive">Не удалось архивировать тест. Повторите попытку.</div>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Отмена</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={busy} aria-busy={busy} onClick={(event) => { event.preventDefault(); void archive(); }}>Архивировать</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <MoveSurveyModal open={!!moving} organizationId={activeOrganization?.id ?? null} surveyName={moving?.name ?? ''} currentProjectId={moving?.project_id ?? ''} onClose={() => setMoving(null)} onMove={async (project) => {
      if (!moving || !canEdit) return;
      try { await moveSurveyToProject(moving.id, project.id); setMoving(null); notifySuccess('Тест перемещён'); }
      catch (error) { notifyError('Не удалось переместить тест'); throw error; }
    }} />
  </>;
};
