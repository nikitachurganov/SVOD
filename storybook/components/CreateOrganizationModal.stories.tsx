import type { Meta, StoryObj } from '@storybook/react-vite';
import { CreateOrganizationModal } from '@/components/layout/CreateOrganizationModal';
import { OrganizationContext } from '@/shared/context/organization.context';
import { organization } from '../fixtures';
import { done, noop } from '../callbacks';

const meta = {
  title: 'Overlays/CreateOrganizationModal',
  id: 'overlays-createorganizationmodal',
  component: CreateOrganizationModal,
  tags: ['autodocs'],
  args: { open: true, onClose: noop },
  parameters: {
    sourceFiles: ['src/components/layout/CreateOrganizationModal.tsx'],
    docs: { description: { component: 'Создание команды с названием и необязательным описанием.' } },
  },
  decorators: [(Story) => (
    <OrganizationContext.Provider value={{
      activeOrganization: organization,
      organizations: [organization],
      canEdit: true,
      isLoading: false,
      setActiveOrganizationId: noop,
      refreshOrganizations: done,
      createOrganization: async () => organization,
    }}>
      <Story />
    </OrganizationContext.Provider>
  )],
} satisfies Meta<typeof CreateOrganizationModal>;

export default meta;
export const Default: StoryObj<typeof meta> = { name: 'Создание команды' };
