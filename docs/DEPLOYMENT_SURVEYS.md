# Деплой сервиса опросов (surveys.svodservice.ru)

Отдельный стек `docker-compose.surveys.yml`: frontend в режиме `surveys` + backend + worker + PostgreSQL + nginx.
Сервер: `194.58.118.39`, домен: `surveys.svodservice.ru`. Общая справка по VPS — [DEPLOYMENT_VPS.md](./DEPLOYMENT_VPS.md).

## 1. DNS
A-запись `surveys` → `194.58.118.39` (проверка: `nslookup surveys.svodservice.ru`).

## 2. Сервер (Ubuntu)
```bash
ssh root@194.58.118.39
apt update && apt install -y git curl
curl -fsSL https://get.docker.com | sh
git clone REPOSITORY_URL /opt/svod && cd /opt/svod
```
Порты 80 и 443 должны быть открыты (`ufw allow 80,443/tcp`).

## 3. Env
```bash
cp .env.surveys.example .env                  # задать POSTGRES_PASSWORD
cp backend/.env.surveys.example backend/.env  # задать SECRET_KEY, OPENROUTER_API_KEY, SMTP_*
python3 -c "import secrets; print(secrets.token_urlsafe(48))"   # для SECRET_KEY
```
S3 нужен только операциям с файлами заявок; опросам он не требуется, значения-заглушки можно оставить.
Без `SMTP_HOST` письма (сброс пароля) не отправляются — ссылка пишется в лог `api`.

## 4. Запуск по HTTP
```bash
docker compose -f docker-compose.surveys.yml up -d --build
curl http://surveys.svodservice.ru/api/health   # {"status":"ok"}
```

## 5. HTTPS
```bash
docker run --rm \
  -v svod-surveys_certbot_certs:/etc/letsencrypt \
  -v svod-surveys_certbot_www:/var/www/certbot \
  certbot/certbot certonly --webroot -w /var/www/certbot \
  -d surveys.svodservice.ru --email YOUR_EMAIL --agree-tos --no-eff-email
```
Затем в `.env` поставить `NGINX_CONF=surveys.svodservice.ru.conf` и:
```bash
docker compose -f docker-compose.surveys.yml up -d nginx
```
Продление — cron из раздела 8 `DEPLOYMENT_VPS.md` с томами `svod-surveys_*` и файлом `docker-compose.surveys.yml`.

## 6. Обновление
```bash
cd /opt/svod && git pull && docker compose -f docker-compose.surveys.yml up -d --build
```

После обновления проверьте маршруты каталога без токена. Каждый должен вернуть `401`, затем в авторизованной сессии проверьте «Недавние тесты» на `/surveys`.

```bash
for route in research screens/available surveys; do
  curl -sS -o /dev/null -w "$route %{http_code}\n" "https://surveys.svodservice.ru/api/$route"
done
```

Если `/api/research` возвращает `404 {"detail":"Not Found"}`, а `/api/surveys` — `401`, проверьте версию контейнера `api`, завершение `migrate` и адрес API в nginx. Проверка `/api/health` может проходить и на старой версии. Пока новый маршрут отсутствует, клиент загружает только опросы через `/api/surveys`. Для тестов экранов нужен обновлённый API с миграцией `063_screens`.

## 7. Мониторинг

Better Stack проверяет страницу входа, `/_health/backend` (API и PostgreSQL) и `/_health/openrouter`. Для двух служебных адресов ожидаемая строка — `SVOD_MONITOR_READY`. Проверить только PostgreSQL можно по `/_health/postgres`.

На VPS файлы из `deploy/monitoring/` развёрнуты в `/opt/svod-monitoring`. Файл `svod-monitoring.cron` установлен как `/etc/cron.d/svod-monitoring`. Он запускает проверку базы каждые 5 минут и настроенного провайдера ИИ каждые 45 минут. Проверка ИИ использует конфигурацию продакшена и проверяет ответ на короткий синтетический запрос. Его токены оплачиваются по тарифу настроенной модели.

Отдельный Compose-сервис из `/opt/svod-monitoring/compose.yml` читает только отметки времени. При ошибке или просроченной отметке он возвращает HTTP 503. Внешние запросы к HTTPS-адресам проверок читают сохранённый результат. Логи проверок доступны через `journalctl -t svod-monitoring`.

При полном отключении стека сначала остановите контейнер мониторинга командой `docker compose -f /opt/svod-monitoring/compose.yml down`. После запуска SVOD снова выполните `docker compose -f /opt/svod-monitoring/compose.yml up -d`.

### «Не удалось загрузить результаты»

Карточка запрашивает `GET /surveys/{id}/results?exclude_flagged=true` при открытии любой вкладки. Если запрос не удался, счётчик «Ответы» берётся из карточки. Архив и отсутствие ответов сами по себе не мешают загрузке.

1. В консоли браузера найдите `survey_results_error`. Запись появляется при первом показе ошибки на «Сводке» или «Аналитике». Переключение вкладок её не дублирует. Новая неудача после «Повторить» получает `retry=true`.
2. При `reason=http` смотрите `http_status`. Для `network`, `timeout`, `client` и `empty` значение 0 означает, что кода HTTP-ошибки нет. Проверьте запрос во вкладке Network и сопоставьте время с журналами nginx и API. Например, 504 от прокси может не оставить ошибки в приложении.
3. Проверьте журнал API за нужный интервал. Время на скриншоте может быть в другом часовом поясе.

```bash
docker compose -f docker-compose.surveys.yml logs --timestamps --since 1h api | grep 'survey_results_failed'
```

| Этап | Что проверить |
|---|---|
| `access` | Существует ли опрос и сохранился ли доступ к команде. При отказе идентификатор не записывается. |
| `load_analysis` | Чтение тарифа и ответов из базы, применение фильтра качества. |
| `aggregate` | Тип исключения, число строк и фильтр. На тестовых данных сбой вызывали неверный формат `quality_flags` и переполнение при расчёте стандартного отклонения. |
| `serialize` | Кодирование результата в JSON. Например, числовое поле со строкой `NaN` может дать недопустимое значение. |

Счётчик Prometheus `svod_survey_results_failures_total{stage,status}` учитывает сбои сервиса расчёта, включая фоновые запросы, и ошибки записи JSON в HTTP-ответ. Число показов сообщения в браузере может отличаться. Ошибки авторизации до вызова сервиса и сетевые сбои смотрите отдельно.

Браузерный тест запускается после сборки сервиса командой `RESEARCH_TEST_RESULTS=1 npm run test:research:ui` с установленным Playwright. Он подменяет запросы тестовыми данными.
