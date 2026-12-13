import type { Meta } from '@storybook/react-vite';
import { SettingsPage } from '../src/pages/SettingsPage';
import { ParticipantsPage } from '../src/pages/ParticipantsPage';
import { AdminPage } from '../src/pages/AdminPage';
import { PlansPage } from '../src/pages/PlansPage';
import { UpgradeFlowPage } from '../src/pages/UpgradeFlowPage';
import { example } from './story';

export default { id: 'screens-workspace', title: 'Screens/Team and Subscription', parameters: { layout: 'fullscreen' } } satisfies Meta;

export const Settings = example('pages/SettingsPage', () => <SettingsPage />, { route: '/settings' });
export const Participants = example('pages/ParticipantsPage', () => <ParticipantsPage />, { route: '/participants' });
export const Admin = example('pages/AdminPage', () => <AdminPage />, { route: '/admin' });
export const Plans = example('pages/PlansPage', () => <PlansPage />, { route: '/pricing', guest: true });
export const Upgrade = example('pages/UpgradeFlowPage', () => <UpgradeFlowPage />, { route: '/upgrade/plan', routePattern: '/upgrade/:step' });
