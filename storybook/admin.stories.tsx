import type { Meta } from '@storybook/react-vite';
import { AdminUsersTab } from '../src/components/admin/AdminUsersTab';
import { AdminRequestsTab } from '../src/components/admin/AdminRequestsTab';
import { AdminStatsTab } from '../src/components/admin/AdminStatsTab';
import { GrantPlanModal } from '../src/components/admin/GrantPlanModal';
import { AdminUserDrawer } from '../src/components/admin/AdminUserDrawer';
import { example } from './story';
import { profile } from './fixtures';
import { noop } from './callbacks';

export default { id: 'components-admin', title: 'Components/Administration' } satisfies Meta;

export const Users = example(['components/admin/AdminUsersTab', 'components/admin/AdminColumnsPicker', 'components/admin/AdminPhoneFilters'], () => <AdminUsersTab onOpenUser={noop} refreshKey={0} />);
export const Requests = example('components/admin/AdminRequestsTab', () => <AdminRequestsTab onOpenUser={noop} onDecided={noop} refreshKey={0} />);
export const Stats = example(['components/admin/AdminStatsTab', 'components/admin/AdminUserCharts'], () => <AdminStatsTab refreshKey={0} />);
export const GrantPlan = example('components/admin/GrantPlanModal', () => <GrantPlanModal open userId={profile.id} overrides={null} onClose={noop} onGranted={noop} />);
export const User = example(['components/admin/AdminUserDrawer', 'components/admin/AdminUserSurveys'], () => <AdminUserDrawer userId={profile.id} onClose={noop} onChanged={noop} />);

import {SupportExample} from './supportExamples'
export const Payments = example('components/support/SupportDesk', () => <SupportExample/>);
export const NoPayments = example('components/support/SupportDesk', () => <SupportExample state="empty"/>);
export const LoadingPayments = example('components/support/SupportDesk', () => <SupportExample state="loading"/>);
export const PaymentError = example('components/support/SupportDesk', () => <SupportExample state="error"/>);
