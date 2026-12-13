import { useNavigate, useSearchParams } from 'react-router-dom';
import { ReturnedPaymentNotice } from '../components/billing/ReturnedPaymentNotice';
import { OrganizationSettingsSection } from '../components/organization/OrganizationSettingsSection';
import { McpConnections } from '../components/organization/McpConnections';
import { HOME_PATH } from '../shared/config/appMode';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { PageTabs } from '../shared/ui/PageTabs';
import { PlansPage } from './PlansPage';

type SettingsTabKey = 'team' | 'plans' | 'integrations';

const TAB_LABELS: Record<SettingsTabKey, string> = {
  team: 'Команда',
  plans: 'Тарифы',
  integrations: 'Интеграции',
};

/**
 * Standalone surveys service: the team's settings and the plans in one place.
 * The plan belongs to the person, so «Тарифы» is there in their own workspace too; «Команда» only in a team.
 */
export const SettingsPage = () => {
  const navigate = useNavigate();
  const { activeOrganization } = useOrganization();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabs: SettingsTabKey[] = activeOrganization ? ['team', 'plans', 'integrations'] : ['plans', 'integrations'];
  const tabParam = searchParams.get('tab') as SettingsTabKey | null;
  const activeTab: SettingsTabKey = tabParam && tabs.includes(tabParam) ? tabParam : tabs[0];
  const setActiveTab = (key: SettingsTabKey) =>
    setSearchParams(key === tabs[0] ? {} : { tab: key }, { replace: true });

  return (
    <div className="registry-page">
      <div className="registry-page__header">
        <div className="mb-3">
          <h1 className="registry-page__title">Настройки команды</h1>
        </div>
        {tabs.length > 1 ? (
          <PageTabs<SettingsTabKey>
            aria-label="Разделы настроек"
            underlined
            value={activeTab}
            onChange={setActiveTab}
            tabs={tabs.map((key) => ({ key, label: TAB_LABELS[key] }))}
          />
        ) : null}
      </div>

      <div className="registry-page__content settings-page__content">
        {activeTab === 'team' ? (
          <OrganizationSettingsSection onAfterDelete={() => navigate(HOME_PATH)} />
        ) : activeTab === 'integrations' ? (
          <McpConnections />
        ) : (
          <>
            <ReturnedPaymentNotice />
            <PlansPage />
          </>
        )}
      </div>
    </div>
  );
};
