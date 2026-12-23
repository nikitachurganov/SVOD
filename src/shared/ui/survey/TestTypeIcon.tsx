import { ClipboardList, PanelsTopLeft } from 'lucide-react';
import type { SurveyListItem } from '@/shared/api/surveys.api';

export function TestTypeIcon({ kind, title }: { kind: SurveyListItem['kind']; title?: string }) {
  const Icon = kind === 'screens' ? PanelsTopLeft : ClipboardList;
  return (
    <span
      className="relative flex size-6 shrink-0 items-center justify-center rounded-lg bg-selected text-on-selected"
      aria-hidden="true"
      title={title}
    >
      <Icon className="size-4" />
    </span>
  );
}
