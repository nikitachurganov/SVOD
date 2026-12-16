# my-app frontend

## Документация

- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) — запуск окружения, команды, тесты, чек-лист перед PR
- [docs/ENV.md](docs/ENV.md) — справочник переменных окружения
- [docs/RUNBOOK.md](docs/RUNBOOK.md) — деплой, мониторинг, диагностика, откат
- [docs/DEPLOYMENT_VPS.md](docs/DEPLOYMENT_VPS.md) — первичная установка на VPS
- [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) — обзор продукта и стека
- [Сопровождение клиентов](docs/CUSTOMER_SUPPORT_SPEC.md) — ТЗ на просмотр аккаунта, журнал платежей, возвраты и Telegram-бота
- [Подключение через MCP](docs/MCP.md) — настройка Claude, Cursor и ChatGPT
- [Скиллы Codex и Claude Code](.codex/README.md) — работа с проектом на другом компьютере

## Сервис «Опросы»

Фронтенд — только сервис опросов (модуль заявок удалён):

```bash
npm run dev             # dev-сервер на http://localhost:5173
npm run dev:surveys     # то же на порту 5174
npm run build           # сборка в dist/
npm run build:surveys   # то же в dist-surveys/
```

Для хостинга нужен SPA-fallback на `index.html`.

## Routing and refresh (404 fix)

The app uses browser history routing (`createBrowserRouter`), so production hosting must rewrite unknown frontend paths to `index.html`.

Configured in this repository:

- `vercel.json` - rewrite all non-API routes to `/index.html`
- `netlify.toml` - `/* -> /index.html` redirect with HTTP 200

If you deploy behind Nginx, use:

```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

Without SPA fallback you will get `404` on page refresh for routes like `/requests`, `/forms/:id`, etc.
