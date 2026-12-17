import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { expect, userEvent, within } from 'storybook/test';
import { teamBilling } from '../fixtures';
import { TeamPlansFaq, TeamPlansPanel } from '@/components/billing/TeamPlansPanel';
import { LEGAL } from '@/shared/config/legal';
import type { TeamBillingSummary } from '@/types/billing';

const summary: TeamBillingSummary = {
  ...teamBilling, plan_code: null, plan_title: null, period_end: null, subscription: null, ai_mode: 'free',
  offers: [
    { kind: 'plus', title: 'Plus', price_kopecks: 49900, price_year_kopecks: 526944, year_discount_percent: 12, seats: 3, days: 30, tokens: 2000000, available: true },
    { kind: 'pro', title: 'Pro', price_kopecks: 139900, price_year_kopecks: 1477344, year_discount_percent: 12, seats: 10, days: 30, tokens: 6000000, available: true },
    { kind: 'pack', title: 'Разовый пакет', price_kopecks: 9900, seats: 0, days: null, tokens: 500000, available: true },
  ],
};

const meta = {
  id: 'layout-plans',
  title: 'Layout/Plans',
  tags: ['autodocs'],
  parameters: {
    sourceFiles: ['components/billing/TeamPlansPanel', 'components/billing/TeamPlanCards', 'pages/PlansPage'],
  },
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
} satisfies Meta;

export default meta;

export const TeamPlans: StoryObj<typeof meta> = {
  name: 'Тарифы команды и частые вопросы',
  render: () => (
    <div className="plans-page">
      <TeamPlansPanel summary={summary} />
      <TeamPlansFaq offers={summary.offers} freeTokens={summary.free.quota} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const email = within(canvasElement).getByRole('link', { name: LEGAL.email });
    await expect(email).toHaveAttribute('href', `mailto:${LEGAL.email}`);
    await expect(email).toHaveStyle({ textDecorationLine: 'none' });
  },
};

export const ProfileSubscription: StoryObj<typeof meta> = {
  name: 'Подписка и история покупок в профиле',
  render: () => <TeamPlansPanel inProfile summary={summary} />,
};

export const AnnualPlus: StoryObj<typeof meta> = {
  name: 'Активный Plus и годовая оплата',
  render: () => <TeamPlansPanel summary={{ ...teamBilling, offers: summary.offers.map(offer => ({
    ...offer, available: offer.kind !== 'pro',
  })) }} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('tab', { name: 'Год' }));
  },
};
