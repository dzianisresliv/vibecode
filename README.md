# AI Tools Platform

Внутренняя платформа, где команды компании (backend, frontend, QA, дизайнеры, PM, владельцы) делятся
AI-инструментами: добавляют их, ищут по роли, категории и тегам, а владелец проверяет новые предложения.

- **Backend:** Laravel 13 (PHP 8.4) — только API, ответы в JSON. MySQL 8.4, кеш в Redis 7.4.
- **Frontend:** Next.js 16 + React 19 + Tailwind CSS 4.
- **Вход:** токен Laravel Sanctum (живёт 8 часов) в httpOnly cookie; вторым шагом — код Google Authenticator,
  если пользователь включил 2FA в профиле.

## Установка

Нужно на компьютере:

- Docker с `docker compose` (Docker Desktop или Colima). PHP и MySQL ставить не нужно — они в контейнерах.
- Node.js 20.9 или новее (проверено на 22).
- Свободные порты 8000 (Laravel) и 3000 (Next.js).

Скачать проект:

```bash
git clone <адрес репозитория> ai-tools
cd ai-tools
```

Создать файлы настроек из образцов:

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Придумать пароли базы и вписать их:

- в `.env` (корень проекта) — `DB_PASSWORD` и `DB_ROOT_PASSWORD`;
- в `backend/.env` — `DB_PASSWORD`, тот же, что в корневом `.env`.

Файлы `.env` и `.env.local` в git не попадают — пароли остаются только на твоём компьютере.

## Запуск с Docker

Docker поднимает 4 контейнера: `mysql`, `redis`, `backend` (PHP-FPM) и `nginx` (отдаёт Laravel на
http://localhost:8000). Порты 8000 и 3000 открыты только на этом компьютере, из локальной сети они недоступны. Next.js запускается на компьютере, не в Docker: в контейнере на macOS он не видел
новые файлы, и официальная документация Next.js 16 тоже советует dev-режим без Docker.

Первый запуск:

```bash
docker compose up -d --build
docker compose exec backend composer install
docker compose exec backend php artisan key:generate
docker compose exec backend php artisan migrate --seed
docker compose exec backend php artisan storage:link
cd frontend
npm install
npm run dev
```

- `migrate --seed` создаёт таблицы, 6 ролей и тестовых пользователей.
- `storage:link` нужен, чтобы скриншоты инструментов открывались по адресу `/storage/...`.

Открыть http://localhost:3000 и войти.

Следующие запуски:

```bash
docker compose up -d
cd frontend && npm run dev
```

Остановить: `Ctrl+C` в окне Next.js, затем `docker compose down` (данные базы сохраняются).

Проверить, что Laravel отвечает: http://localhost:8000/api/ping.

### Тестовые пользователи

Пароль у всех — `password`. Только для локального запуска: при `APP_ENV=production` seed не создаёт
этих пользователей.

- `ivan@admin.local` — Owner
- `petar@backend.local` — Backend
- `elena@frontend.local` — Frontend
- `maria@pm.local` — PM
- `georgi@qa.local` — QA
- `anna@designer.local` — Designer

## Как добавляются инструменты

Через интерфейс: меню **Добавить инструмент**.

1. Обязательные поля: **Название**, **Ссылка**, **Описание**.
2. По желанию: ссылка на документацию, документация в markdown, как используется, реальные примеры.
3. **Рекомендуемые роли** — отметить роли, которым инструмент полезен (по ним работает фильтр списка).
4. **Категория** — выбрать существующие или вписать новую, она создастся вместе с инструментом.
5. **Теги** — через запятую, например `ide, бесплатный, llm`.
6. **Скриншоты** — jpg, png или webp, до 5 МБ каждый, до 10 штук.

После сохранения инструмент получает статус **«На проверке»**. В общем списке он появится, когда Owner
одобрит его в разделе **Модерация инструментов**. Свои инструменты в любом статусе автор видит в **Профиле**.

Через API (нужен токен из `POST /api/login`):

```bash
curl -X POST http://localhost:8000/api/tools \
  -H "Authorization: Bearer <токен>" -H "Accept: application/json" \
  -d "name=Cursor&url=https://cursor.com&description=IDE с AI"
```

Скриншоты — отдельным запросом `POST /api/tools/{id}/images` (поле `images[]`, multipart).

## Оценки и комментарии

- На странице инструмента (клик по названию в списке) — описание, скриншоты, оценка и комментарии.
- **Оценка** — от 1 до 5 звёзд, одна от пользователя, её можно изменить. Свой инструмент оценить нельзя.
  В списке у карточки — средняя оценка и число оценок.
- **Комментарии** — до 2000 символов, не больше 10 в минуту. Удалить комментарий может его автор и Owner.
- Оценивать и комментировать можно только одобренные инструменты.

## Роли и права

Роли: **Owner, Backend, Frontend, PM, QA, Designer** (таблица `roles`). У пользователя одна роль.

Любой вошедший пользователь:

- видит одобренные инструменты и фильтрует их по роли, категории, названию и тегу;
- добавляет инструменты (они уходят на проверку);
- открывает свой профиль, видит свои инструменты и включает или выключает 2FA.

Только Owner:

- **Модерация инструментов** — одобрить или отклонить новые предложения;
- **Журнал активности** — кто и когда входил, добавлял, менял, одобрял;

- Неодобренный инструмент открывают только его автор и Owner.
- Менять и удалять инструмент и его скриншоты могут только автор и Owner. Если автор изменил одобренный
  инструмент или добавил скриншоты, инструмент снова уходит на проверку.

Как защищено:

- **Laravel** — окончательная проверка. Все адреса, кроме входа и `/api/ping`, требуют токен (`auth:sanctum`).
  Адреса `/api/admin/*` закрыты middleware `role:owner`: другая роль получает `403`.
- **Next.js** — `frontend/proxy.ts` до открытия страницы: без входа отправляет на `/login`, а раздел не для
  своей роли — на главную с сообщением «Нет доступа». Какие разделы каким ролям доступны — в
  `frontend/lib/access.ts`, меню — в `frontend/app/dashboard/menu.ts`.
- Вход: не больше 5 попыток в минуту на один email, одинаковая ошибка и одинаковое время ответа для неверного email и
  неверного пароля. Остальные адреса API — не больше 120 запросов в минуту, `/api/ping` — не больше 60.
  У каждого лимита свой счётчик (`app/Providers/AppServiceProvider.php`).

## Безопасность

- Пароли и ключи — только в `.env`-файлах, которые не попадают в git. В репозитории — образцы `.env.example`.
- `APP_DEBUG=false` в образце: при ошибке API не показывает код и пути файлов. Включать только при отладке.
- Ссылки инструментов — только `http`/`https`; длина полей и число тегов, ролей и категорий ограничены.
- Скриншоты — только jpg, png, webp. Nginx выполняет только `public/index.php`: загруженный файл не может
  запуститься как программа. Скрытые файлы (`.env`, `.git`) Nginx не отдаёт.
- CORS: браузер разрешает обращаться к API только сайту из `FRONTEND_URL`.
- Защитные заголовки (Nginx и Next.js): страницу нельзя встроить в чужой сайт, браузер не угадывает тип файла.
- Секрет 2FA хранится в базе зашифрованным ключом `APP_KEY`.
- Проверка библиотек на известные уязвимости: `docker compose exec backend composer audit` и `npm audit`
  в папке `frontend`.

## AI-агенты

Правила для AI-агентов — `AGENTS.md` (корень, `backend`, `frontend`). Как запустить агента и стартовые
промпты — [docs/ai-agents.md](docs/ai-agents.md).

## Структура проекта

```
backend/            Laravel (API)
  app/Http/Controllers/   обработчики запросов API
  app/Http/Middleware/    EnsureRole — проверка роли
  app/Models/             модели: User, Role, Tool, Category, Tag, ToolImage, ActivityLog
  app/Services/           TwoFactor (2FA), ToolStats (кеш счётчиков), Audit (журнал)
  database/migrations/    структура базы
  routes/api.php          все адреса API
frontend/           Next.js
  app/                    страницы: login, dashboard (инструменты, профиль, админка)
  app/actions/            Server Actions — запросы к Laravel с сервера Next.js
  lib/                    вход, запросы к API, права по ролям
  proxy.ts                проверка входа и роли до открытия страницы
docker/             Dockerfile для PHP, настройки Nginx и лимиты загрузки
docker-compose.yml  mysql, redis, backend, nginx (пароли — из .env)
docs/               документация для AI-агентов и стартовые промпты
AGENTS.md           правила для AI-агентов
```
