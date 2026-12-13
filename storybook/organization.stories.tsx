import type { Meta } from '@storybook/react-vite';
import { InviteMemberModal } from '../src/components/organization/InviteMemberModal';
import { JoinLinkModal } from '../src/components/organization/JoinLinkModal';
import { JoinRequestsTable } from '../src/components/organization/JoinRequestsTable';
import { MemberAiLimitInput } from '../src/components/organization/MemberAiLimitInput';
import { OrganizationSettingsSection } from '../src/components/organization/OrganizationSettingsSection';
import { TeamQuotaSummary } from '../src/components/organization/TeamQuotaSummary';
import { McpConnections } from '../src/components/organization/McpConnections';
import { AccountSkeleton } from '../src/shared/ui/skeletons/AccountSkeleton';
import { ProfileAvatarCard } from '../src/components/profile/ProfileAvatarCard';
import { ProfileAiTab } from '../src/components/profile/ProfileAiTab';
import { ProfileSubscriptionTab } from '../src/components/profile/ProfileSubscriptionTab';
import { ProfileFeature } from '../src/components/profile/ProfileFeature';
import { example } from './story';
import { Wrench } from 'lucide-react';
import { organization } from './fixtures';
import { noop } from './callbacks';

export default { id: 'components-organization', title: 'Components/Organization' } satisfies Meta;

export const Invite = example('components/organization/InviteMemberModal', () => <InviteMemberModal open onClose={noop} organizationId={organization.id} />);
export const JoinLink = example('components/organization/JoinLinkModal', () => <JoinLinkModal open onClose={noop} organizationId={organization.id} />);
export const JoinRequests = example('components/organization/JoinRequestsTable', () => <JoinRequestsTable requests={[]} loading={false} onDecided={noop} />);
export const AiLimit = example('components/organization/MemberAiLimitInput', () => <MemberAiLimitInput value={10000} onCommit={noop} />);
export const Workspaces = example('components/organization/OrganizationSettingsSection', () => <OrganizationSettingsSection />);
export const Mcp = example('components/organization/McpConnections', () => <McpConnections />);
export const McpLoading = example('shared/ui/skeletons/AccountSkeleton', () => <AccountSkeleton section="integrations" />);
export const TeamQuota = example('components/organization/TeamQuotaSummary', () => <TeamQuotaSummary
  usage={{ seats_used: 2, seats_limit: 3, readers: 1, readers_limit: 10, plan_code: 'researcher',
    billing_enabled: true, ai_pool_used: 12000, ai_pool_max: 50000, ai_pool_resets_at: null,
    ai_spent_by_user: {}, seat_window_days_left: 2 }}
  canBuy onBuy={noop} manages
/>);
export const ProfileAvatar = example('components/profile/ProfileAvatarCard', () => <ProfileAvatarCard />);
export const ProfileAi = example('components/profile/ProfileAiTab', () => <ProfileAiTab />);
export const ProfileSubscription = example('components/profile/ProfileSubscriptionTab', () => <ProfileSubscriptionTab />);
export const ProfileFeatureCard = example('components/profile/ProfileFeature', () => <ProfileFeature icon={<Wrench size={20} />} title="Интеграции" description="Управляйте подключениями команды." />);
