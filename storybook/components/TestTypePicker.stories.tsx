import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { organization } from '../fixtures';
import { done, noop } from '../callbacks';
import { OrganizationContext } from '@/shared/context/organization.context';
import { QuickTestTypes, TestTypePicker } from '@/shared/ui/survey/TestTypePicker';
import { SurveyStartOptions } from '@/shared/ui/survey/SurveyStartOptions';
import { NewTestPage } from '@/pages/NewTestPage';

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
    docs: { description: { component: 'В каждой категории доступные карточки расположены первыми. «Экраны» открывают шесть сценариев и пустой тест. «Пять секунд» и «Первый клик» ведут к соответствующим шаблонам. В окне «Как начнем» можно создать опрос с ИИ, вручную или по шаблону. Обе кнопки под полем доступны сразу. Для подбора укажите тему или цель опроса. Кнопка «Все шаблоны» ведёт на отдельную страницу со всеми шаблонами.' } },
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
export const WithAssistant: StoryObj<typeof meta> = {
  name: 'Типы тестов и помощник',
  parameters: { layout: 'fullscreen' },
  render: () => <NewTestPage />,
};
export const AssistantOpen: StoryObj<typeof meta> = {
  name: 'Открытый помощник',
  parameters: { layout: 'fullscreen' },
  render: () => <NewTestPage initialAssistantOpen />,
};
export const TemplateFinder: StoryObj<typeof meta> = {
  name: 'Подбор шаблона по цели опроса',
  parameters: { docs: { description: { story: 'Диалог с искрами обозначает создание с ИИ, лист с карандашом — ручное создание. В тёмной теме при фокусе рамка поля становится светло-серой. При ошибке рамка остаётся красной.' } } },
  render: () => <div className="mx-auto max-w-[51rem]"><SurveyStartOptions /></div>,
};
export const QuickStart: StoryObj<typeof meta> = {
  name: 'Быстрое создание и кнопка «Новый тест» на главной',
  parameters: { docs: { description: { story: 'Кнопка «Опрос» открывает выбор способа создания. У трёх недоступных типов есть замок и подсказка при наведении или фокусе с клавиатуры.' } } },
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
