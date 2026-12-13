import type { Meta } from '@storybook/react-vite';
import { PublicLegalLayout } from '../src/components/legal/PublicLegalLayout';
import { LegalPage } from '../src/pages/LegalPage';
import { OfferPage } from '../src/pages/OfferPage';
import { TermsPage } from '../src/pages/TermsPage';
import { PrivacyPage } from '../src/pages/PrivacyPage';
import { ConsentPage } from '../src/pages/ConsentPage';
import { RefundPage } from '../src/pages/RefundPage';
import { ContactsPage } from '../src/pages/ContactsPage';
import { example } from './story';

export default { id: 'screens-legal', title: 'Screens/Legal', parameters: { layout: 'fullscreen' } } satisfies Meta;

export const Index = example('pages/LegalPage', () => <LegalPage />, { route: '/legal', guest: true });
export const PublicShell = example('components/legal/PublicLegalLayout', () => <PublicLegalLayout />, { route: '/legal', guest: true });
export const Offer = example('pages/OfferPage', () => <OfferPage />, { route: '/offer', guest: true });
export const Terms = example('pages/TermsPage', () => <TermsPage />, { route: '/terms', guest: true });
export const Privacy = example('pages/PrivacyPage', () => <PrivacyPage />, { route: '/privacy', guest: true });
export const Consent = example('pages/ConsentPage', () => <ConsentPage />, { route: '/consent', guest: true });
export const Refund = example('pages/RefundPage', () => <RefundPage />, { route: '/refund', guest: true });
export const Contacts = example('pages/ContactsPage', () => <ContactsPage />, { route: '/contacts', guest: true });
