import { AccountSkeleton } from '@/shared/ui/skeletons/AccountSkeleton';
import { useEffect, useRef, useState } from 'react';
import { Collapse, Drawer, Table, Tag } from 'antd';
import { ChevronDown, History } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { TeamPlanCards } from './TeamPlanCards';
import type { CollapseProps } from 'antd';
import { Link } from 'react-router-dom';
import { billingActionError, createTeamCheckout, listTeamPayments } from '../../shared/api/billing.api';
import { LEGAL } from '../../shared/config/legal';
import type { QuoteTerm, TeamBillingSummary, TeamOfferInfo, TeamPaymentInfo } from '../../types/billing';
import { formatDay, formatNumber, formatPrice } from './billingFormat';
import './billing.css';

/** The team's plan, its balances kept apart, and what can be bought for this team */
export const TeamPlansPanel = ({
  summary,
  onChanged,
  inProfile = false,
}: {
  summary: TeamBillingSummary;
  onChanged?: () => void;
  inProfile?: boolean;
}) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const buy = async (kind: string, term: QuoteTerm) => {
    setBusy(kind);
    setError(null);
    try {
      const { confirmation_url } = await createTeamCheckout(summary.organization_id, kind, 'plans', term);
      window.location.assign(confirmation_url);
    } catch (err) {
      setError(billingActionError(err, 'Не удалось начать оплату.'));
      onChanged?.();
    } finally {
      setBusy(null);
    }
  };

  const balance = summary.subscription;
  return (
    <TeamPlanCards
      signedIn
      offers={summary.offers}
      freeTokens={summary.free.quota}
      summary={summary}
      busy={busy}
      onBuy={buy}
      heading={inProfile ? (
        <div className="flex items-center gap-2">
          <h3 className="plans-page__title">Тарифы</h3>
          {summary.can_buy && <TeamHistoryButton organizationId={summary.organization_id} />}
        </div>
      ) : undefined}
    >
      {error && <Alert type="error" showIcon title={error} />}
      {summary.ai_mode === 'suspended' && (
        <Alert type="warning" showIcon title="Токены+ закончились"
          description="Работа с ИИ приостановлена до покупки пакета или обновления квоты." />
      )}
      <div className="pricing-plans__balance">
        {balance && <span>
          Осталось {formatNumber(balance.remaining)} Токенов+ по подписке.
          {balance.resets_at && ` Обновление ${formatDay(balance.resets_at)}.`}
        </span>}
        {(summary.purchased_tokens > 0 || summary.subscription) && (
          <span>В пакетах осталось {formatNumber(summary.purchased_tokens)} Токенов+ без срока действия.</span>
        )}
        {summary.permanent_tools && <span>Все методики и выгрузка CSV доступны навсегда.</span>}
        {!summary.can_buy && <span>Оплачивать покупки может только владелец команды.</span>}
      </div>
    </TeamPlanCards>
  );
};

export const TeamPublicCatalog = (props: { offers: TeamOfferInfo[]; freeTokens: number; signedIn: boolean }) => (
  <TeamPlanCards {...props} />
);

interface Row {
  key: string;
  label: string;
  free: string;
  pack: string;
  plus: string;
  pro: string;
}

const priceOf = (offers: TeamOfferInfo[], kind: string): TeamOfferInfo | undefined =>
  offers.find((offer) => offer.kind === kind);

/** What each offer gives, side by side (docs/MONETIZATION_TEAM_SPEC.md, sections 1–3) */
const comparisonRows = (offers: TeamOfferInfo[], freeTokens: number): Row[] => {
  const tokens = (kind: string) => formatNumber(priceOf(offers, kind)?.tokens ?? 0);
  const seats = (kind: string) => String(priceOf(offers, kind)?.seats ?? '');
  return [
    {
      key: 'tokens',
      label: 'ИИ на команду',
      free: `${formatNumber(freeTokens)} токенов базовой модели`,
      pack: `${tokens('pack')} Токенов+`,
      plus: `${tokens('plus')} Токенов+`,
      pro: `${tokens('pro')} Токенов+`,
    },
    {
      key: 'term',
      label: 'Срок действия квоты',
      free: 'Каждый месяц со дня создания команды',
      pack: 'Без срока, можно докупать',
      plus: 'Месяц, без переноса остатка',
      pro: 'Месяц, без переноса остатка',
    },
    {
      key: 'models',
      label: 'Модель ИИ',
      free: 'Базовая (GLM Flash)',
      pack: 'Выбор модели, пока есть Токены+',
      plus: 'Выбор модели, пока есть Токены+',
      pro: 'Выбор модели, пока есть Токены+',
    },
    {
      key: 'seats',
      label: 'Места с владельцем',
      free: '1',
      pack: 'Как у команды',
      plus: `${seats('plus')}, читатели сверх лимита`,
      pro: `${seats('pro')}, читатели сверх лимита`,
    },
    { key: 'collect', label: 'Опросы и ответы', free: 'Без ограничений', pack: 'Без ограничений', plus: 'Без ограничений', pro: 'Без ограничений' },
    { key: 'methods', label: 'Методики и выгрузка CSV', free: '5 базовых, без CSV', pack: 'Все, навсегда', plus: 'Все', pro: 'Все' },
    { key: 'compare', label: 'Сравнение групп и фильтр качества', free: 'Нет', pack: 'Нет', plus: 'Да', pro: 'Да' },
  ];
};

export const PlansFaq = ({ title, items }: { title: string; items: CollapseProps['items'] }) => (
  <section className="plans-page__faq">
    <h2 className="plans-page__section-title">{title}</h2>
    <Collapse
      ghost
      expandIconPlacement="end"
      expandIcon={({ isActive }) => (
        <ChevronDown aria-hidden="true" className={`size-4 text-muted-foreground transition-transform ${isActive ? 'rotate-180' : ''}`} />
      )}
      className="flex min-w-0 flex-col gap-2.5"
      classNames={{
        header: 'items-center rounded-lg px-5 py-3 text-sm font-medium text-foreground',
        body: 'px-5 pt-0 pb-4',
      }}
      items={items?.map(item => ({
        ...item,
        className: 'min-w-0 rounded-lg bg-fill transition-colors has-[.ant-collapse-header:hover]:bg-fill-hover',
      }))}
    />
  </section>
);

/** The questions people ask before paying, for the team model */
export const TeamPlansFaq = ({ offers, freeTokens }: { offers: TeamOfferInfo[]; freeTokens: number }) => {
  const pack = priceOf(offers, 'pack');
  const items: CollapseProps['items'] = [
    {
      key: 'comparison',
      label: 'Подробное сравнение: что входит в каждый вариант (таблица)',
      children: (
        <div className="plans-page__table" style={{ marginTop: 8 }}>
          <Table<Row>
            rowKey="key"
            pagination={false}
            size="middle"
            dataSource={comparisonRows(offers, freeTokens)}
            columns={[
              { title: '', dataIndex: 'label', key: 'label' },
              { title: 'Бесплатно', dataIndex: 'free', key: 'free', width: 170 },
              { title: 'Пакет', dataIndex: 'pack', key: 'pack', width: 170 },
              { title: 'Plus', dataIndex: 'plus', key: 'plus', width: 170 },
              { title: 'Pro', dataIndex: 'pro', key: 'pro', width: 170 },
            ]}
          />
        </div>
      ),
    },
    {
      key: 'team',
      label: 'Для кого действует покупка?',
      children: (
        <p className="plans-faq__answer">
          Тариф, пакет, места и баланс относятся к одной команде. Если у вас несколько команд, покупка для одной не
          меняет другие. Все опросы команды расходуют общий баланс, выбирать опрос или включать анализ отдельно не нужно.
          Покупает владелец команды.
        </p>
      ),
    },
    {
      key: 'tokens',
      label: 'Что такое Токены+ и как они расходуются?',
      children: (
        <p className="plans-faq__answer">
          Токены+ — единица оплаты ИИ. 1 000 токенов базовой модели стоят 200 Токенов+, сильной модели — 1 000. Сначала
          расходуется квота подписки, затем купленные пакеты. Квота подписки сгорает в конце оплаченного месяца, пакеты
          действуют без срока.
        </p>
      ),
    },
    {
      key: 'ended',
      label: 'Что будет, когда подписка закончится или Токены+ кончатся?',
      children: (
        <p className="plans-faq__answer">
          Сравнение групп и фильтр качества закрываются, опросы и ответы остаются. Если команда покупала пакет, все
          методики и выгрузка CSV остаются навсегда, а купленные Токены+ можно тратить дальше. Если в оплаченный месяц
          закончились и квота, и пакеты, работа с ИИ приостанавливается до докупки пакета
          {pack ? ` за ${formatPrice(pack.price_kopecks)}` : ''} или нового месяца подписки.
        </p>
      ),
    },
    {
      key: 'activation',
      label: 'Как и когда активируется доступ после оплаты?',
      children: (
        <p className="plans-faq__answer">
          Сервис {LEGAL.serviceName} — это цифровая облачная платформа, доставка физических носителей не осуществляется.
          Тариф или пакет начисляется команде на{' '}
          <a href={LEGAL.siteUrl} target="_blank" rel="noreferrer">
            {LEGAL.siteUrl.replace(/^https?:\/\//, '')}
          </a>{' '}
          автоматически сразу после успешного платежа. При оплате по счёту — в течение одного рабочего дня с момента
          поступления средств.
        </p>
      ),
    },
    {
      key: 'recurring',
      label: 'Будут ли списываться деньги автоматически?',
      children: (
        <p className="plans-faq__answer">
          Нет. Вы сами выбираете срок оплаты Plus или Pro. При оплате за год вся сумма списывается сразу,
          а квота Токенов+ обновляется каждый месяц. Продлить подписку можно на странице «Тарифы».
        </p>
      ),
    },
    {
      key: 'refund',
      label: 'Как вернуть деньги, если сервис не подошёл?',
      children: (
        <p className="plans-faq__answer">
          Отправьте заявку на <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Возврат денежных средств потребителю
          осуществляется в течение 10 календарных дней в соответствии со ст. 32 Закона РФ «О защите прав потребителей».
          Подробный порядок — в <Link to="/legal#refund">Условиях возврата</Link>.
        </p>
      ),
    },
    {
      key: 'invoice',
      label: 'Можно ли оплатить по безналичному расчёту (по счёту для юрлиц)?',
      children: (
        <p className="plans-faq__answer">
          Да. Отправьте реквизиты организации, название команды и выбранный вариант на{' '}
          <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Мы подготовим счёт и начислим тариф команде в течение
          одного рабочего дня после поступления оплаты.
        </p>
      ),
    },
  ];
  return <PlansFaq title="Частые вопросы и сравнение" items={items} />;
};

export const TeamHistoryButton = ({ organizationId }: { organizationId: string }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton
        variant="ghost"
        size="xs"
        aria-label="История покупок"
        title="История покупок"
        onClick={() => setOpen(true)}
      >
        <History className="size-4" aria-hidden="true" />
      </IconButton>
      <Drawer
        open={open}
        title="История покупок"
        placement="right"
        size="min(640px, 100vw)"
        closable={{ placement: 'end' }}
        onClose={() => setOpen(false)}
        destroyOnHidden
      >
        <TeamPaymentHistory organizationId={organizationId} bare />
      </Drawer>
    </>
  );
};

const purchaseTitle = (row: TeamPaymentInfo) => {
  if (row.plan_code === 'team_pack') return 'Разовый пакет, 500 000 Токенов+';
  const plan = row.plan_code === 'plus' ? 'Plus' : row.plan_code === 'pro' ? 'Pro' : row.plan_code;
  return `${plan}, ${row.term === 'year' ? '1 год' : '1 месяц'}`;
};

const purchaseDate = (row: TeamPaymentInfo) => formatDay(row.paid_at ?? row.created_at);
const refundTag = (row: TeamPaymentInfo) =>
  row.refunded_kopecks > 0 ? <Tag>Возврат {formatPrice(row.refunded_kopecks)}</Tag> : null;

/** The purchases of the team, each one apart (a repeated confirmation of one payment is still one row) */
export const TeamPaymentHistory = ({ organizationId, bare = false }: { organizationId: string; bare?: boolean }) => {
  const [rows, setRows] = useState<{ id: string; items: TeamPaymentInfo[] } | null>(null);
  const request = useRef<{ id: string; payments: Promise<TeamPaymentInfo[]> } | null>(null);
  const narrow = useMediaQuery('(max-width: 575px)');
  const compact = bare && narrow;

  useEffect(() => {
    let cancelled = false;
    // Share the request across effect replays only for this drawer and team.
    if (request.current?.id !== organizationId) {
      request.current = { id: organizationId, payments: listTeamPayments(organizationId) };
    }
    request.current.payments
      .then((items) => {
        if (!cancelled) setRows({ id: organizationId, items });
      })
      .catch(() => {
        if (!cancelled) setRows({ id: organizationId, items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const items = rows && rows.id === organizationId ? rows.items : null;
  if (!items) return <AccountSkeleton section="purchases" />;
  return (
    <section>
      {bare ? null : <h2 className="plans-page__section-title">Покупки команды</h2>}
      <Table<TeamPaymentInfo>
        className="app-data-table"
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={items}
        locale={{ emptyText: 'Покупок пока нет' }}
        columns={[
          { title: 'Дата', key: 'date', hidden: compact, render: (_, row) => purchaseDate(row) },
          {
            title: 'Что куплено',
            key: 'what',
            render: (_, row) => (
              <>
                {purchaseTitle(row)}
                {compact && (
                  <div className="mt-1 flex flex-col items-start gap-1 text-xs text-muted-foreground">
                    {purchaseDate(row)}
                    {refundTag(row)}
                  </div>
                )}
              </>
            ),
          },
          { title: 'Сумма', key: 'amount', render: (_, row) => formatPrice(row.amount_kopecks) },
          { title: '', key: 'refund', hidden: compact, render: (_, row) => refundTag(row) },
        ]}
      />
    </section>
  );
};
