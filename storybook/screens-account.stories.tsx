import type { Meta } from '@storybook/react-vite';
import { AuthPage } from '../src/pages/AuthPage';
import { AuthPageClassic } from '../src/pages/AuthPage.classic';
import { ResetPasswordPage } from '../src/pages/ResetPasswordPage';
import { VerifyEmailPage } from '../src/pages/VerifyEmailPage';
import { OAuthCallbackPage } from '../src/pages/OAuthCallbackPage';
import { ActivateAccountPage } from '../src/pages/ActivateAccountPage';
import { JoinOrganizationPage } from '../src/pages/JoinOrganizationPage';
import { McpConsentPage } from '../src/pages/McpConsentPage';
import { ProfilePage } from '../src/pages/ProfilePage';
import { example } from './story';

export default { id: 'screens-account', title: 'Screens/Account', parameters: { layout: 'fullscreen' } } satisfies Meta;

export const SignIn = example('pages/AuthPage', () => <AuthPage />, { route: '/auth', guest: true, figma: 'screens-account--sign-in' });
export const Registration = example('pages/AuthPage', () => <AuthPage />, { route: '/auth?mode=register', guest: true, figma: 'screens-account--registration' });
export const ForgotPassword = example('pages/AuthPage', () => <AuthPage />, { route: '/auth', routeState: { mode: 'forgot' }, guest: true, figma: 'screens-account--forgot-password' });
export const ClassicSignIn = example(['pages/AuthPage.classic', 'components/auth/AuthHeroBackground'], () => <AuthPageClassic />, { route: '/auth', guest: true, classic: true, figma: 'screens-account--classic-sign-in' });
export const ClassicRegistration = example('pages/AuthPage.classic', () => <AuthPageClassic />, { route: '/auth?mode=register', guest: true, classic: true, figma: 'screens-account--classic-registration' });
export const ResetPassword = example('pages/ResetPasswordPage', () => <ResetPasswordPage />, { route: '/reset-password/fixture-token', routePattern: '/reset-password/:token', guest: true });
export const VerifyEmail = example('pages/VerifyEmailPage', () => <VerifyEmailPage />, { route: '/verify-email/fixture-token', routePattern: '/verify-email/:token', guest: true });
export const OAuthCallback = example('pages/OAuthCallbackPage', () => <OAuthCallbackPage />, { route: '/auth/oauth', guest: true });
export const Activate = example('pages/ActivateAccountPage', () => <ActivateAccountPage />, { route: '/activate/fixture-token', routePattern: '/activate/:token', guest: true });
export const JoinOrganization = example('pages/JoinOrganizationPage', () => <JoinOrganizationPage />, { route: '/join/fixture-token', routePattern: '/join/:token', guest: true });
export const McpConsent = example('pages/McpConsentPage', () => <McpConsentPage />, { route: '/mcp/connect?request=storybook' });
export const Profile = example('pages/ProfilePage', () => <ProfilePage />, { route: '/profile' });
export const Integrations = example('pages/ProfilePage', () => <ProfilePage />, { route: '/profile?tab=integrations' });
export const Subscription = example('pages/ProfilePage', () => <ProfilePage />, { route: '/profile?tab=subscription' });
