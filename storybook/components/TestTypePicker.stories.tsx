import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { organization } from '../fixtures';
import { done, noop } from '../callbacks';
import { OrganizationContext } from '@/shared/context/organization.context';
import { QuickTestTypes, TestTypePicker } from '@/shared/ui/survey/TestTypePicker';
import { SurveyStartOptions } from '@/shared/ui/survey/SurveyStartOptions';

const workspace = {
  activeOrganization: organization,
  organizations: [organization],
  canEdit: true,
  isLoading: false,
  setActiveOrganizationId: noop,
  refreshOrganizations: done,
  createOrganization: async () => organization,
};

const meta = {
  title: 'Layout/TestTypePicker',
  id: 'layout-testtypepicker',
  tags: ['autodocs'],
  component: TestTypePicker,
  parameters: {
    docs: { description: { component: 'В окне «Как начнем» можно создать опрос с ИИ, вручную или по шаблону. Обе кнопки под полем доступны сразу. Для подбора укажите тему или цель опроса. Кнопка «Все шаблоны» открывает каталог без описания.' } },
    sourceFiles: ['shared/ui/survey/TestTypePicker', 'pages/NewTestPage', 'shared/ui/survey/CreateResearchButton', 'shared/ui/survey/SurveyStartOptions', 'shared/ui/survey/TemplateGallery', 'shared/ui/form-builder/AutoGrowInput'],
  },
  decorators: [(Story) => (
    <OrganizationContext.Provider value={workspace}>
      <MemoryRouter initialEntries={['/surveys/new']}>
        <div className="sv-ui mx-auto w-full max-w-5xl"><Story /></div>
      </MemoryRouter>
    </OrganizationContext.Provider>
  )],
} satisfies Meta<typeof TestTypePicker>;

export default meta;
export const Default: StoryObj<typeof meta> = { name: 'Типы тестов' };
export const TemplateFinder: StoryObj<typeof meta> = {
  name: 'Подбор шаблона по цели опроса',
  parameters: { docs: { description: { story: 'В тёмной теме при фокусе рамка поля становится светло-серой. При ошибке рамка остаётся красной.' } } },
  render: () => <div className="mx-auto max-w-[51rem]"><SurveyStartOptions /></div>,
};
export const QuickStart: StoryObj<typeof meta> = {
  name: 'Быстрые теги и кнопка «Новый тест» на главной',
  parameters: { docs: { description: { story: 'Откройте «Опрос», чтобы проверить плавное появление окна и вторичную кнопку подбора шаблона. Теги с замком показывают подсказку о скором запуске.' } } },
  render: () => <QuickTestTypes />,
};
export const Scrollable: StoryObj<typeof meta> = {
  name: 'Прокрутка списка и окна опроса',
  decorators: [(Story) => <div className="max-h-96 overflow-y-auto"><Story /></div>],
};
export const Mobile: StoryObj<typeof meta> = {
  name: 'На телефоне',
  decorators: [(Story) => <div className="mx-auto max-w-80"><Story /></div>],
};
