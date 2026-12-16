import type { Meta } from '@storybook/react-vite';
import { UsageBar } from '../src/components/billing/UsageBar';
import { AiQuotaNote } from '../src/components/billing/AiQuotaNote';
import { PlanActions } from '../src/components/billing/PlanActions';
import { UpgradeModal } from '../src/components/billing/UpgradeModal';
import { CheckoutModal } from '../src/components/billing/CheckoutModal';
import { PlanRequestModal } from '../src/components/billing/PlanRequestModal';
import { ConsentChecklist } from '../src/components/billing/ConsentChecklist';
import { SeatStepper, TermSwitch } from '../src/components/billing/SeatConfigurator';
import { SeatsPanel, AddSeatsDialog } from '../src/components/billing/SeatsPanel';
import { SubscriptionHowItWorks } from '../src/components/billing/SubscriptionHowItWorks';
import { PaymentHistory } from '../src/components/billing/PaymentHistory';
import { SubscriptionHistory } from '../src/components/billing/SubscriptionHistory';
import { TeamPaymentHistory, TeamPlansPanel, TeamPublicCatalog, TeamPlansFaq } from '../src/components/billing/TeamPlansPanel';
import { example } from './story';
import { useState, type ComponentProps } from 'react';
import { organization, plans, subscription, teamBilling } from './fixtures';
import type { QuoteTerm } from '../src/types/billing';
import { noop } from './callbacks';
import { NOTHING_ACCEPTED } from '../src/components/billing/consents';

function SeatStory() {
  const [seats, setSeats] = useState(2);
  const [term, setTerm] = useState<QuoteTerm>('month');
  return <div className="grid justify-start gap-4"><SeatStepper value={seats} onChange={setSeats} max={10} /><TermSwitch value={term} onChange={setTerm} /></div>;
}

function ConsentStory() {
  const [accepted, setAccepted] = useState<ComponentProps<typeof ConsentChecklist>['accepted']>(NOTHING_ACCEPTED);
  return <ConsentChecklist accepted={accepted} onChange={setAccepted} />;
}

export default { id: 'components-billing', title: 'Components/Billing' } satisfies Meta;

export const Usage = example('components/billing/UsageBar', () => <div className="grid max-w-md gap-5"><UsageBar label="Ответы" metric={{ used: 42, max: 200 }} /><UsageBar label="Тесты" metric={{ used: 5, max: 5 }} /></div>);
export const QuotaNote = example('components/billing/AiQuotaNote', () => <AiQuotaNote />);
export const Plans = example('components/billing/PlanActions', () => <PlanActions />);
export const Upgrade = example('components/billing/UpgradeModal', () => <UpgradeModal open onClose={noop} />);
export const Checkout = example('components/billing/CheckoutModal', () => <CheckoutModal open onClose={noop} />);
export const PlanRequest = example('components/billing/PlanRequestModal', () => <PlanRequestModal open onClose={noop} onSent={noop} />);
export const Consent = example('components/billing/ConsentChecklist', () => <ConsentStory />);
export const SeatConfiguration = example('components/billing/SeatConfigurator', () => <SeatStory />);
export const Seats = example('components/billing/SeatsPanel', () => <SeatsPanel subscription={subscription} plans={plans} />);
export const AddSeats = example('components/billing/SeatsPanel', () => <AddSeatsDialog current={1} max={10} windowDaysLeft={2} periodEnd={subscription.current_period_end} onClose={noop} />);
export const Subscription = example('components/billing/SubscriptionHowItWorks', () => <SubscriptionHowItWorks subscription={subscription} seatMode={false} />);
export const Payments = example('components/billing/PaymentHistory', () => <PaymentHistory reloadKey={0} />);
export const History = example('components/billing/SubscriptionHistory', () => <SubscriptionHistory reloadKey={0} />);
export const TeamHistory = example('components/billing/TeamPlansPanel', () => <TeamPaymentHistory organizationId={organization.id} />);
export const TeamPlans = example('components/billing/TeamPlansPanel', () => <TeamPlansPanel summary={{ ...teamBilling, can_buy: true }} />);
export const TeamPlansReader = example('components/billing/TeamPlansPanel', () => <TeamPlansPanel summary={{ ...teamBilling, can_buy: false }} />);
export const PublicTeamPlans = example('components/billing/TeamPlansPanel', () => <>
  <TeamPublicCatalog offers={teamBilling.offers} freeTokens={teamBilling.free.quota} signedIn={false} />
  <TeamPlansFaq offers={teamBilling.offers} freeTokens={teamBilling.free.quota} />
</>);

import {RefundExample,ReplyExample} from './supportExamples'
export const RefundRequest = example('components/support/Refund', () => <RefundExample/>);
export const RefundReply = example('components/support/Refund', () => <ReplyExample/>);
