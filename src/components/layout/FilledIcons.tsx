import type { ReactNode } from 'react';

/**
 * Filled twins of the lucide section icons, for the active tab of the phone's bar. Same 24px grid and
 * outer size; filling the outline icons as they are would swallow the door and the list lines.
 */
export type FilledIcon = (props: { className?: string }) => ReactNode;

const Svg = ({ className, children }: { className?: string; children: ReactNode }) => <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{children}</svg>;

export const HomeFilled: FilledIcon = ({ className }) => <Svg className={className}>
  <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2h-4v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8H5a2 2 0 0 1-2-2z" />
</Svg>;

/** The sheet with its clip; the list is cut out of it */
export const ClipboardListFilled: FilledIcon = ({ className }) => <Svg className={className}>
  <g stroke="none">
    <rect x="7" y="1" width="10" height="6" rx="2" />
    <path fillRule="evenodd" d="M5 3h1v3a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V3h1a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 10.5a1.1 1.1 0 1 1 0 2.2a1.1 1.1 0 1 1 0-2.2zM12 10.5h4a1.1 1.1 0 0 1 0 2.2h-4a1.1 1.1 0 0 1 0-2.2zM8 15.5a1.1 1.1 0 1 1 0 2.2a1.1 1.1 0 1 1 0-2.2zM12 15.5h4a1.1 1.1 0 0 1 0 2.2h-4a1.1 1.1 0 0 1 0-2.2z" />
  </g>
</Svg>;

export const FolderFilled: FilledIcon = ({ className }) => <Svg className={className}>
  <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
</Svg>;

export const UsersFilled: FilledIcon = ({ className }) => <Svg className={className}>
  <circle cx="9" cy="7" r="4" />
  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2z" />
  <path d="M16 3.128a4 4 0 0 1 0 7.744z" />
  <path d="M19 15.13A4 4 0 0 1 22 19v2h-3z" />
</Svg>;
