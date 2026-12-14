import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { AppButton } from '@/shared/ui/AppButton';
import { copyToClipboard } from './participants.utils';

const clients = ['Codex', 'Cursor', 'ChatGPT', 'Claude'] as const;
type Client = typeof clients[number];
type SetupTab = Client | 'JSON';

const chatLocation: Record<Client, string> = {
  ChatGPT: 'в новый чат ChatGPT',
  Claude: 'в новый чат Claude',
  Cursor: 'в чат Cursor в режиме Agent',
  Codex: 'в новый чат Codex',
};

function serverConfig(url: string) {
  return JSON.stringify({ mcpServers: { svod: { url } } }, null, 2);
}

function setupPrompt(client: Client, url: string) {
  if (client === 'Codex' || client === 'Cursor') {
    return [
      serverConfig(url),
      client === 'Codex'
        ? 'Подключи СВОД глобально в Codex через codex mcp add. Если потребуется вход, запусти codex mcp login svod.'
        : 'Подключи СВОД к Cursor через .cursor/mcp.json текущего проекта. Для входа запусти Connect в Tools & MCP.',
      'Если сервер уже подключён, используй его. Сохрани остальные настройки. Вход через OAuth я подтвержу в браузере. Не запрашивай пароли, коды или токены.',
      'Для проверки вызови только list_teams и покажи доступные команды. Если нужен новый чат, скажи, что в нём спросить.',
    ].join('\n\n');
  }
  const setup = {
    ChatGPT: 'В Plugins выбери «+» → Add custom MCP server. Укажи имя СВОД, адрес в Connection и OAuth с автоматической регистрацией клиента (DCR). Покажи мне предупреждение перед созданием плагина. После установки выбери @СВОД в новом чате.',
    Claude: 'В Customize → Connectors → Add → Custom → Web укажи имя СВОД и URL сервера. Выбери Sign in now и OAuth client → Register automatically.',
  };
  return [
    `Подключи СВОД к ${client} через MCP с OAuth. Адрес сервера — ${url}`,
    `Сначала проверь, доступен ли уже инструмент list_teams сервера СВОД. Если да, сразу перейди к проверке. Если нет, выполни доступные тебе шаги настройки. ${setup[client]}`,
    'Сохрани существующие подключения. Если нет доступа к настройкам, веди меня по одному шагу и говори, куда нажать и что вставить. Если нужен новый чат, скажи, как продолжить в нём.',
    'Вход и подтверждение доступа к аккаунту оставь мне. Не запрашивай пароли, коды или токены. Для проверки достаточно чтения.',
    'После подключения вызови только list_teams и назови доступные команды. Не читай ответы на опросы и ничего не меняй в СВОДе. Сообщи об успехе только после ответа сервера. Если проверка не удалась, объясни причину и следующий шаг.',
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
            <summary className="cursor-pointer py-3 text-sm text-muted-foreground">Текст сообщения</summary>
            <div className="rounded-lg bg-fill p-3 whitespace-pre-wrap select-text">{text}</div>
          </details>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-fill p-2 pl-3">
          <code className="min-w-0 grow whitespace-pre-wrap text-[13px] select-all [overflow-wrap:anywhere]">{text}</code>
          {button}
        </div>
      )}
      {status === 'failed' && <div role="alert">Браузер не разрешил копирование. Выделите текст выше и скопируйте вручную.</div>}
    </div>
  );
}

function JsonConfig({ url }: { url: string }) {
  const [existing, setExisting] = useState(false);
  const text = existing
    ? `"svod": ${JSON.stringify({ url }, null, 2)}`
    : serverConfig(url);
  return (
    <div className="my-3">
      <label className="inline-flex cursor-pointer items-center gap-2">
        <input type="checkbox" checked={existing} onChange={(event) => setExisting(event.target.checked)} />
        В файле уже есть другие серверы
      </label>
      <CopyBlock key={text} text={text} label={existing ? 'Скопировать запись' : 'Скопировать JSON'} />
      <p className="mt-2 text-muted-foreground">
        {existing
          ? <>Вставьте запись в начало <code>mcpServers</code> и поставьте запятую перед следующей записью. Если <code>svod</code> уже есть, обновите только адрес.</>
          : 'Вставьте весь блок в пустой файл конфигурации.'}
      </p>
    </div>
  );
}

function ManualSteps({ client, url }: { client: Client; url: string }) {
  const address = <CopyBlock text={url} label="Скопировать адрес" />;
  switch (client) {
    case 'ChatGPT':
      return <>
        <li>Откройте <a className="underline underline-offset-2" href="https://chatgpt.com/plugins" target="_blank" rel="noopener noreferrer">Плагины ChatGPT</a> и выберите <strong>Добавить → Добавить пользовательский сервер MCP</strong>.</li>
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
        <li>Добавьте СВОД и сохраните файл.<JsonConfig url={url} /></li>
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

function ClientGuide({ client, url }: { client: Client; url: string }) {
  const manual = (
    <ol className="mt-3 mb-0 flex list-decimal flex-col gap-3 pl-5 marker:font-semibold">
      <ManualSteps client={client} url={url} />
      <li>Войдите в СВОД и нажмите <strong>«Подключить»</strong>. По умолчанию доступны все команды аккаунта. Можно ограничить доступ одной командой. Для создания черновиков разрешите запись.</li>
      <li>Откройте новый чат в {client}.{client === 'ChatGPT' && <> Введите <strong>@</strong> и выберите <strong>СВОД</strong>.</>} Спросите «Какие команды доступны в СВОДе?» Затем укажите нужную команду в запросе.</li>
    </ol>
  );
  if (client === 'Codex' || client === 'Cursor') {
    return <>
      <h3 className="mb-1 text-base font-semibold">Подключить СВОД к {client}</h3>
      <p>Скопируйте сообщение, вставьте его {chatLocation[client]} и отправьте.</p>
      <CopyBlock text={setupPrompt(client, url)} label="Скопировать сообщение" prompt />
      <p className="mt-3 text-muted-foreground">
        Когда откроется СВОД, выберите команды и нажмите «Подключить». Если {client} попросит открыть новый чат, спросите «Какие команды доступны в СВОДе?»
      </p>
      <details className="mt-4 border-t border-border pt-3">
        <summary className="cursor-pointer font-medium">Настроить вручную</summary>
        {manual}
      </details>
    </>;
  }
  return <>
    <h3 className="mb-3 text-base font-semibold">Подключить {client}</h3>
    {manual}
    <details className="mt-4 border-t border-border pt-3">
      <summary className="cursor-pointer font-medium">Попросить ИИ помочь с настройкой</summary>
      <p className="mt-2">Вставьте промпт {chatLocation[client]}. Если у ИИ нет доступа к настройкам, он подскажет, куда нажать.</p>
      <CopyBlock text={setupPrompt(client, url)} label="Скопировать промпт" prompt />
    </details>
  </>;
}

type GuideProps = { url: string; initialTab?: SetupTab; pluginUrl?: string };

export function McpSetupGuide({ url, initialTab = 'Codex', pluginUrl = import.meta.env.VITE_CHATGPT_PLUGIN_URL }: GuideProps) {
  const listing = url === 'https://surveys.svodservice.ru/api/mcp'
    && pluginUrl && /^https:\/\/chatgpt\.com\/plugins\/[\w-]+(?:\/[\w-]+)*\/?$/.test(pluginUrl)
    ? pluginUrl : undefined;
  return (
    <Tabs<SetupTab>
      defaultValue={initialTab}
      aria-label="Куда подключить СВОД"
      options={[...clients, 'JSON' as const].map((client) => ({ value: client, label: client }))}
      block
      className="gap-4 text-sm leading-5 [overflow-wrap:anywhere] [&_[role=tab]]:flex-auto [&_[role=tab]]:min-w-fit [&_[role=tab]]:px-1 [&_[role=tab]]:text-xs [&_[role=tab]]:whitespace-nowrap"
    >
      <TabsContent value="JSON">
        <h3 className="mb-1 text-base font-semibold">Конфигурация MCP</h3>
        Для Cursor и других приложений с разделом <code>mcpServers</code> и поддержкой OAuth. Для ChatGPT откройте соседнюю вкладку с его названием.
        <JsonConfig url={url} />
        После сохранения выберите <strong>svod</strong> в приложении и подтвердите доступ в СВОДе. Нужную команду укажите в чате.
      </TabsContent>
      {clients.map((client) => (
        <TabsContent key={client} value={client}>
          {client === 'ChatGPT' && listing ? <>
            <h3 className="mb-1 text-base font-semibold">СВОД в ChatGPT</h3>
            <p>Установите плагин и подтвердите доступ к аккаунту. В новом чате выберите <strong>@СВОД</strong> и спросите «Какие команды мне доступны?»</p>
            <AppButton type="primary" className="mt-3" href={listing} target="_blank" rel="noopener noreferrer" icon={<ExternalLink size={16} />}>Подключить к ChatGPT</AppButton>
          </> : <ClientGuide client={client} url={url} />}
        </TabsContent>
      ))}
    </Tabs>
  );
}
