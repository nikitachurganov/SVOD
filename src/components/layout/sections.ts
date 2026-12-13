import { ClipboardList, Folder, Home, Users, type LucideIcon } from 'lucide-react';
import { ClipboardListFilled, FolderFilled, HomeFilled, UsersFilled, type FilledIcon } from './FilledIcons';

export interface Section {
  label: string;
  path: string;
  Icon: LucideIcon;
  /** The active section in the sidebar and the phone's bar */
  ActiveIcon: FilledIcon;
  isActive: (pathname: string) => boolean;
}

/** The main sections of the new design: the sidebar and the phone's bottom bar list the same ones */
export const SECTIONS: Section[] = [
  { label: 'Главная', path: '/surveys', Icon: Home, ActiveIcon: HomeFilled, isActive: (pathname) => pathname === '/surveys' },
  { label: 'Тесты', path: '/surveys/studies', Icon: ClipboardList, ActiveIcon: ClipboardListFilled, isActive: (pathname) => pathname === '/surveys/studies' || /^\/surveys\/(?!projects|templates|resources)[^/]+/.test(pathname) },
  { label: 'Проекты', path: '/surveys/projects', Icon: Folder, ActiveIcon: FolderFilled, isActive: (pathname) => pathname.startsWith('/surveys/projects') },
  { label: 'Участники', path: '/participants', Icon: Users, ActiveIcon: UsersFilled, isActive: (pathname) => pathname.startsWith('/participants') },
];
