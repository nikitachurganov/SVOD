import type { Meta, StoryObj } from '@storybook/react-vite';
import { HomeBanner } from '@/shared/ui/survey/HomeBanner';
import '@/survey-home.css';

const meta = {
  title: 'Layout/HomeBanner',
  id: 'layout-homebanner',
  component: HomeBanner,
  tags: ['autodocs'],
  args: { greeting: 'Добрый день, Никита!' },
  argTypes: { greeting: { name: 'Приветствие' } },
  parameters: {
    layout: 'fullscreen',
    sourceFiles: ['shared/ui/survey/HomeBanner', 'pages/SurveyHomePage'],
    docs: { description: { component: 'Аркадий ходит вдоль нижней границы баннера справа, над кнопкой «Новый тест». На узком экране маршрут сокращается. Во время остановок Аркадий оглядывается, а при включённом уменьшении движения стоит справа.' } },
  },
  decorators: [(Story) => (
    <div className="app-survey-home__content">
      <Story />
      <div className="app-home-surface"><div className="app-home-card h-24" /></div>
    </div>
  )],
} satisfies Meta<typeof HomeBanner>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Приветствие на главной' };
export const LongName: Story = {
  name: 'Узкий баннер с длинным именем',
  args: { greeting: 'Добрый вечер, Александра!' },
  decorators: [(Story) => <div style={{ maxWidth: 360 }}><Story /></div>],
};
