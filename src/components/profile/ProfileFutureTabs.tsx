import { Switch } from 'antd';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { ApiOutlined, RobotOutlined } from '../../shared/ui/materialIcons';
import { FeaturePlaceholder } from './FeaturePlaceholder';

const NOTE = 'Эти настройки станут доступны после запуска. Сейчас они не влияют на работу сервиса.';

/** Placeholders for the personal AI settings; nothing here is saved yet */
export const ProfileAiTab = () => (
  <section className="profile-page__panel" aria-labelledby="profile-ai-title">
    <div className="profile-page__section">
      <h3 id="profile-ai-title" className="profile-page__section-title">
        Работа с ИИ
      </h3>
      <FeaturePlaceholder
        icon={<RobotOutlined />}
        title="ИИ-ассистент"
        description="Включите или отключите помощника при работе с опросами."
      >
        <Switch disabled aria-label="ИИ-ассистент" />
      </FeaturePlaceholder>
      <FeaturePlaceholder
        icon={<ApiOutlined />}
        title="Подключение MCP"
        description="Подключите свои MCP-серверы, чтобы ассистент мог работать с вашими данными и сервисами."
      >
        <Button disabled>Подключить</Button>
      </FeaturePlaceholder>
      <p className="profile-page__hint">{NOTE}</p>
    </div>
  </section>
);
