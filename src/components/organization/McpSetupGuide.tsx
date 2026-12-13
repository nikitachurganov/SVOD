import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { AppButton } from '@/shared/ui/AppButton';
import { copyToClipboard } from './participants.utils';

const clients = ['ChatGPT', 'Claude', 'Cursor', 'Codex'] as const;
type Client = typeof clients[number];

const chatLocation: Record<Client, string> = {
  ChatGPT: 'в новый чат ChatGPT',
  Claude: 'в новый чат Claude',
  Cursor: 'в чат Cursor в режиме Agent',
  Codex: 'в новый чат Codex',
};

function setupPrompt(client: Client, url: string) {
  const setup = {
    ChatGPT: 'В Plugins выбери «+» → Add custom MCP server. Укажи имя СВОД, адрес в Connection и OAuth с автоматической регистрацией клиента (DCR). Покажи мне предупреждение перед созданием плагина. После установки выбери @СВОД в новом чате.',
    Claude: 'В Customize → Connectors → Add → Custom → Web укажи имя СВОД и URL сервера. Выбери Sign in now и OAuth client → Register automatically.',
    Cursor: 'В .cursor/mcp.json текущего проекта добавь в mcpServers запись "svod": ' + JSON.stringify({ url }) + '. Создай файл, если его нет. Сохрани остальные записи. В Tools & MCP запусти Connect для svod.',
    Codex: `Проверь через «codex mcp list», есть ли svod. Если нет, выполни «codex mcp add svod --url ${url}». Если вход не начался, выполни «codex mcp login svod».`,
  };
  return [
    `Подключи СВОД к ${client} через MCP с OAuth. Адрес сервера — ${url}`,
    `Сначала проверь, доступен ли уже инструмент get_team сервера СВОД. Если да, сразу перейди к проверке. Если нет, выполни доступные тебе шаги настройки. ${setup[client]}`,
    'Сохрани существующие подключения. Если нет доступа к настройкам, веди меня по одному шагу и говори, куда нажать и что вставить. Если нужен новый чат, скажи, как продолжить в нём.',
    'Вход, выбор команды и подтверждение доступа оставь мне. Не запрашивай пароли, коды или токены. Для проверки достаточно чтения.',
    'После подключения вызови только get_team и назови мою команду. Не читай ответы на опросы и ничего не меняй в СВОДе. Сообщи об успехе только после ответа сервера. Если проверка не удалась, объясни причину и следующий шаг.',
  ].join('\n\n');
}

function CopyBlock({ text, label, prompt = false }: { text: string; label: string; prompt?: boolean }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (status !== 'copied') return;
    const timer = window.setTimeout(() => setStatus('idle'), 2500);
    return () => window.clearTimeout(timer);
  }, [status]);

  const button = (
    <AppButton
      type={prompt ? 'primary' : 'outline'}
      size={prompt ? 'middle' : 'small'}
      icon={status === 'copied' ? <Check size={16} /> : <Copy size={16} />}
      onClick={async () => setStatus(await copyToClipboard(text) ? 'copied' : 'failed')}
    >
      <span aria-live="polite">{status === 'copied' ? 'Скопировано' : label}</span>
    </AppButton>
  );
  return (
    <div className="mt-2">
      {prompt ? (
        <div className="flex flex-wrap items-start gap-3">
          {button}
          <details className="min-w-0 grow basis-36" open={status === 'failed' || undefined}>
            <summary className="cursor-pointer py-2 text-sm text-muted-foreground">Текст промпта</summary>
            <div className="whitespace-pre-wrap select-text">{text}</div>
          </details>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-fill p-2 pl-3">
          <code className="min-w-0 grow whitespace-pre-wrap text-[13px] select-all">{text}</code>
          {button}
        </div>
      )}
      {status === 'failed' && <div role="alert">Браузер не разрешил копирование. Выделите текст выше и скопируйте вручную.</div>}
    </div>
  );
}

function ManualSteps({ client, url }: { client: Client; url: string }) {
  const address = <CopyBlock text={url} label="Скопировать адрес" />;
  switch (client) {
    case 'ChatGPT':
      return <>
        <li>Откройте <a className="underline underline-offset-2" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT</a> в браузере. В разделе <strong>Plugins</strong> нажмите <strong>+ → Add custom MCP server</strong>.</li>
        <li>В поле <strong>Name</strong> введите «СВОД». В <strong>Connection</strong> вставьте адрес сервера и выберите <strong>OAuth</strong> с автоматической регистрацией клиента (DCR).{address}</li>
        <li>Прочитайте предупреждение. Если согласны, поставьте галочку и нажмите <strong>Create as a plugin</strong>. Проверьте инструменты и установите плагин.</li>
      </>;
    case 'Claude':
      return <>
        <li>Откройте <a className="underline underline-offset-2" href="https://claude.ai/" target="_blank" rel="noopener noreferrer">Claude</a> и выберите <strong>Customize → Connectors → Add → Custom → Web</strong>.</li>
        <li>Введите имя «СВОД». В поле <strong>Remote MCP server URL</strong> вставьте адрес и нажмите <strong>Continue</strong>.{address}</li>
        <li>В <strong>Authentication</strong> выберите <strong>Sign in now</strong>, а в <strong>OAuth client</strong> — <strong>Register automatically</strong>. Нажмите <strong>Add</strong>, затем <strong>Connect</strong>, если появится эта кнопка.</li>
      </>;
    case 'Cursor':
      return <>
        <li>В Cursor откройте папку проекта. В ней откройте или создайте файл <strong>.cursor/mcp.json</strong>.</li>
        <li>В пустой файл вставьте весь JSON. Если есть другие серверы, добавьте только запись «svod» внутрь <strong>mcpServers</strong>. Сохраните файл.
          <CopyBlock text={JSON.stringify({ mcpServers: { svod: { url } } }, null, 2)} label="Скопировать JSON" />
        </li>
        <li>Откройте <strong>Cursor Settings → Tools &amp; MCP</strong>. Найдите <strong>svod</strong> и нажмите <strong>Connect</strong>.</li>
      </>;
    case 'Codex':
      return <>
        <li>Откройте терминал на компьютере с установленным Codex CLI. Вставьте команду и нажмите Enter.
          <CopyBlock text={`codex mcp add svod --url ${url}`} label="Скопировать команду" />
        </li>
        <li>Если браузер не открылся, выполните в этом же терминале <code>codex mcp login svod</code>.</li>
      </>;
  }
}

export function McpSetupGuide({ url }: { url: string }) {
  return (
    <Tabs<Client>
      defaultValue="ChatGPT"
      aria-label="Куда подключить СВОД"
      options={clients.map((client) => ({ value: client, label: client }))}
      block
      className="gap-4 text-sm leading-5 [overflow-wrap:anywhere]"
    >
      {clients.map((client) => (
        <TabsContent key={client} value={client}>
          <h3 className="mb-1 text-base font-semibold">Попросить ИИ настроить подключение</h3>
          Вставьте промпт {chatLocation[client]} и отправьте. Если ИИ не может менять настройки, он проведёт вас по шагам. Вход и выбор команды останутся за вами.
          <CopyBlock text={setupPrompt(client, url)} label="Скопировать промпт" prompt />
          <h3 className="mt-5 mb-3 text-base font-semibold">Подключить вручную</h3>
          <ol className="m-0 flex list-decimal flex-col gap-3 pl-5 marker:font-semibold">
            <ManualSteps client={client} url={url} />
            <li>В окне СВОДа войдите в аккаунт, выберите команду и нажмите <strong>«Подключить»</strong>. Для просмотра достаточно чтения. Разрешайте запись, только если хотите создавать тесты или сохранять отчёты.</li>
            <li>Откройте новый чат в {client}.{client === 'ChatGPT' && <> Введите <strong>@</strong> и выберите <strong>СВОД</strong>.</>} Отправьте сообщение «Вызови get_team в СВОДе и назови мою команду». Если название верное, подключение работает.</li>
          </ol>
          {client === 'ChatGPT' && <div className="mt-3 text-[13px] text-muted-foreground">Нет Plugins? Проверьте Settings → Apps → Create. Если добавление недоступно, уточните права у администратора рабочего пространства.</div>}
        </TabsContent>
      ))}
    </Tabs>
  );
}
