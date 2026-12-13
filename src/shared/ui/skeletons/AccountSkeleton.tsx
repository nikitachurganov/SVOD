import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const labels = {
  team: 'команды',
  members: 'участников команды',
  plans: 'тарифов',
  integrations: 'MCP-подключений',
  profile: 'профиля',
  security: 'настроек безопасности',
  ai: 'настроек ИИ',
  balance: 'остатков',
  usage: 'истории использования',
  operations: 'операций ИИ',
  subscription: 'подписки',
  purchases: 'истории покупок',
};

type Section = keyof typeof labels;

function Bar({ className }: { className: string }) {
  return <Skeleton className={cn('h-3.5 max-w-full bg-fill-hover motion-reduce:animate-none', className)} />;
}

function PlanCards() {
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <Bar className="h-6 w-24" />
        <Bar className="h-8 w-28" />
      </div>
      <div className="grid gap-4 @min-[700px]:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex min-w-0 flex-col gap-5 rounded-xl bg-fill p-5">
            <Bar className="h-4 w-1/3" />
            <Bar className="h-6 w-3/4" />
            <Bar className="w-full" />
            <Bar className="w-2/3" />
            <Bar className="h-11 w-full rounded-xl" />
            <Bar className="my-1 h-8 w-1/2" />
            <Bar className="w-3/4" />
            <Bar className="w-1/2" />
            <Bar className="w-5/6" />
            <Bar className="w-2/3" />
          </div>
        ))}
      </div>
      <Bar className="h-24 w-full rounded-xl" />
    </>
  );
}

function Placeholder({ section }: { section: Section }) {
  switch (section) {
    case 'plans':
    case 'subscription':
      return <>
        {section === 'subscription' && <Bar className="h-20 w-full" />}
        <PlanCards />
      </>;
    case 'team':
      return <>
        <Bar className="h-32 w-full rounded-xl" />
        <Bar className="h-48 w-full rounded-xl" />
        <Bar className="h-40 w-full rounded-xl" />
      </>;
    case 'members':
      return <><Bar className="h-10 w-[25rem]" /><Bar className="h-9 w-44" /></>;
    case 'integrations':
      return <>
        <div className="flex flex-col gap-2">
          <Bar className="w-[46rem]" />
          <Bar className="w-2/3 @max-[24rem]:w-full @min-[46rem]:hidden" />
          <Bar className="w-2/3 @min-[24rem]:hidden" />
        </div>
        <Bar className="w-48" />
        <Bar className="w-56" />
        <Bar className="w-36" />
      </>;
    case 'balance':
      return <><Bar className="w-52" /><Bar className="h-20 w-full" /></>;
    case 'ai':
    case 'usage':
      return <>
        {section === 'ai' && <Placeholder section="balance" />}
        <Bar className="w-56" />
        <Bar className="h-28 w-full" />
        <Placeholder section="operations" />
      </>;
    case 'operations':
    case 'purchases':
      return [0, 1, 2].map((row) => (
        <div key={row} className="flex items-center justify-between gap-4 py-2">
          <Bar className="w-1/4" /><Bar className="w-1/3" /><Bar className="w-1/6" />
        </div>
      ));
    case 'profile':
    case 'security':
      return <>
        {section === 'profile' && (
          <div className="flex items-center justify-between">
            <Bar className="w-36" /><Bar className="size-16 rounded-full" />
          </div>
        )}
        <Bar className="h-5 w-40" />
        {section === 'security' && <Bar className="h-11 w-full" />}
        <div className="grid gap-4 @min-[540px]:grid-cols-2">
          <Bar className="h-11 w-full" /><Bar className="h-11 w-full" />
        </div>
        <Bar className="h-9 w-32" />
        {section === 'profile' && <Bar className="mt-4 h-6 w-60" />}
      </>;
  }
}

export function AccountSkeleton({ section }: { section: Section }) {
  return (
    <div role="status" aria-label={`Загрузка ${labels[section]}`} className="@container flex min-w-0 flex-col gap-5 py-1">
      <Placeholder section={section} />
    </div>
  );
}
