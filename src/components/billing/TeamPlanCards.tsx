import { Tabs } from '@/components/ui/tabs';
import { useState, type ReactNode } from 'react';
import { ChartNoAxesCombined, ClipboardList, Download, Layers, Sparkles, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tag } from '@/components/ui/tag';
import { AiGlow } from '@/shared/ui/AiGlow';
import { AppButton } from '@/shared/ui/AppButton';
import type { QuoteTerm, TeamBillingSummary, TeamOfferInfo } from '@/types/billing';
import { formatDay, formatNumber, formatPrice } from './billingFormat';
import { seatsWord } from './seatPricing';
import './team-plan-cards.css';

type Props = {
  offers: TeamOfferInfo[];
  freeTokens: number;
  signedIn: boolean;
  heading?: ReactNode;
  summary?: TeamBillingSummary;
  busy?: string | null;
  onBuy?: (kind: string, term: QuoteTerm) => void;
  children?: ReactNode;
};

function PlanFeatures({ offer, freeTokens }: { offer?: TeamOfferInfo; freeTokens: number }) {
  return (
    <ul className="pricing-plan__features">
      <li><Sparkles />{offer ? `${formatNumber(offer.tokens)} Токенов+ в месяц` : `${formatNumber(freeTokens)} токенов в месяц`}</li>
      <li><Users />{offer ? `${offer.seats} ${seatsWord(offer.seats)} в команде` : '1 место в команде'}</li>
      <li><ClipboardList />Без лимита на опросы и ответы</li>
      <li><Layers />{offer ? 'Все методики' : '5 базовых методик'}</li>
      {offer && <>
        <li><ChartNoAxesCombined />Сравнение групп и фильтр качества</li>
        <li><Download />Выгрузка в CSV</li>
      </>}
    </ul>
  );
}

export function TeamPlanCards({ offers, freeTokens, signedIn, heading, summary, busy, onBuy, children }: Props) {
  const [term, setTerm] = useState<QuoteTerm>('month');
  const plans = offers.filter(offer => offer.days);
  const pack = offers.find(offer => offer.kind === 'pack');
  const discount = plans[0]?.year_discount_percent;
  const hasYear = discount && plans.every(plan => plan.price_year_kopecks && plan.year_discount_percent === discount);
  const annual = Boolean(hasYear && term === 'year');
  const active = plans.find(plan => plan.kind === summary?.plan_code)?.kind;
  const publicAction = (label: string, primary = false) => (
    <Button asChild variant={primary ? 'default' : 'outline'} className="w-full">
      <Link to={signedIn ? '/plans' : '/auth'}>{label}</Link>
    </Button>
  );
  const currentButton = <AppButton disabled type="outline" block>Текущий тариф</AppButton>;
  const buy = (offer: TeamOfferInfo, renew = false) => {
    const oneOff = offer.kind === 'pack';
    const label = oneOff ? 'Купить пакет' : `Перейти на ${offer.title}`;
    if (!summary) return publicAction(label, offer.kind === 'plus');
    const enabled = summary.can_buy && offer.available;
    return (
      <AppButton
        type={renew ? 'link' : offer.kind === 'plus' ? 'primary' : 'outline'}
        size={renew ? 'small' : 'middle'}
        block={!renew}
        disabled={!enabled || !!busy}
        loading={busy === offer.kind}
        onClick={() => onBuy?.(offer.kind, !oneOff && annual ? 'year' : 'month')}
      >
        {!summary.can_buy ? 'Оплачивает владелец'
          : !offer.available ? 'Пока недоступно'
          : renew ? `Продлить на ${annual ? 'год' : 'месяц'}` : label}
      </AppButton>
    );
  };

  return (
    <div className="pricing-plans">
      <div className="plans-page__title-row">
        {heading ?? <h1 className="plans-page__title">Тарифы</h1>}
        {hasYear ? (
          <Tabs<QuoteTerm>
            variant="compact"
            className="ml-auto"
            aria-label="Период оплаты"
            value={term}
            disabled={!!busy}
            onValueChange={setTerm}
            options={[
              { value: 'month', label: 'Месяц' },
              { value: 'year', label: 'Год' },
            ]}
          />
        ) : null}
      </div>
      <div className="pricing-plans__grid">
        <article className="pricing-plan">
          <h2>Бесплатный</h2>
          <div className="pricing-plan__intro">
            <h3>Для старта</h3>
            <p>Создавайте опросы и собирайте обратную связь.</p>
          </div>
          {!summary ? publicAction('Начать бесплатно') : !active ? currentButton : (
            <AppButton disabled type="outline" block>После подписки</AppButton>
          )}
          <div className="pricing-plan__price"><strong>0 ₽</strong> / месяц</div>
          <PlanFeatures freeTokens={freeTokens} />
        </article>
        {plans.map(offer => {
          const plus = offer.kind === 'plus';
          const current = active === offer.kind;
          const yearPrice = annual ? offer.price_year_kopecks : null;
          return (
            <article key={offer.kind} className={plus ? 'pricing-plan pricing-plan--popular' : 'pricing-plan'}>
              {plus && <>
                <AiGlow />
                <Tag size="md" tone="brand" className="pricing-plan__badge w-max">Самый популярный</Tag>
              </>}
              <h2>{offer.title}</h2>
              <div className="pricing-plan__intro">
                <h3>{plus ? 'Для команды' : 'Для больших команд'}</h3>
                <p>{plus ? 'Работайте вместе и сравнивайте ответы разных групп.' : 'Проводите больше опросов и анализируйте ответы с ИИ.'}</p>
              </div>
              {current ? currentButton : buy(offer)}
              <div className="pricing-plan__price">
                <strong>{formatPrice(yearPrice ? yearPrice / 12 : offer.price_kopecks)}</strong> / месяц
                {yearPrice && <small>К оплате за год — {formatPrice(yearPrice)}</small>}
              </div>
              <PlanFeatures offer={offer} freeTokens={freeTokens} />
              {current && <div className="pricing-plan__renew">
                {summary?.period_end && <span>Оплачено до {formatDay(summary.period_end)}</span>}
                {summary?.can_buy && buy(offer, true)}
              </div>}
            </article>
          );
        })}
      </div>
      {children}
      {pack && <article className="pricing-plan-pack">
        <div>
          <h2>{pack.title}</h2>
          <p>{formatNumber(pack.tokens)} Токенов+ без срока действия.</p>
        </div>
        <strong>{formatPrice(pack.price_kopecks)}</strong>
        {buy(pack)}
      </article>}
    </div>
  );
}
