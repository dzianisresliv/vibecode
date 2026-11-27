<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Правила проекта для AI-агентов (frontend, Next.js)

- Общие правила — `../AGENTS.md`. Блок выше дописывает сам `next dev`: перед кодом читать документацию
  в `node_modules/next/dist/docs/` — в Next.js 16 многое изменилось (например, middleware теперь `proxy.ts`).
- Next.js ходит в Laravel только с сервера (Server Actions, серверные компоненты). Токен входа — в httpOnly
  cookie `auth_token`; не передавать его в браузерный JavaScript и не класть в `localStorage`.
- Данные, которые читают cookies или запросы без кеша, — внутри `<Suspense>` (включён `cacheComponents`).
- Цвета темы — только из `app/globals.css` (`bg-primary`, `text-muted` и т.п.), не `zinc-*` напрямую.
- Перед «готово»: `npx tsc --noEmit` и `npm run lint` без ошибок.
