import { AppTooltip } from '@/shared/ui/AppTooltip';
import { Info } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';

export function SurveyAiTitle() {
  return (
    <span className="sv-ui inline-flex items-center gap-1">
      ИИ-помощник
      <AppTooltip title="В ответах ИИ возможны неточности" onClickOpen>
        <IconButton type="button" variant="ghost" className="text-muted-foreground" aria-label="О точности ответов ИИ">
          <Info aria-hidden="true" />
        </IconButton>
      </AppTooltip>
    </span>
  );
}
