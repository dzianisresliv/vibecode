import Link from "next/link";
import { Suspense } from "react";
import { getActivity, type ActivityEntry } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader } from "../../page-header";

// Журнал активности: http://localhost:3000/dashboard/admin/activity
// Только Owner: кто, что и когда сделал. Фильтры по пользователю и действию, по 50 записей на страницу

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const inputClass = "w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-base sm:text-sm";

export default function ActivityPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <PageHeader title="Журнал активности" subtitle="Кто, что и когда сделал. Записи только добавляются — их нельзя изменить." />
      <Suspense fallback={<p className="text-muted">Загрузка журнала…</p>}>
        <Activity searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

// Цвет метки действия: ошибки входа — красным, остальное — подсветкой палитры
function actionClass(action: string): string {
  if (action === "auth.login_failed" || action === "tool.rejected" || action === "tool.deleted") {
    return "border border-danger text-danger";
  }
  return "bg-accent text-accent-fg";
}

async function Activity({ searchParams }: { searchParams: SearchParams }) {
  const me = await getCurrentUser();
  // Proxy уже не пустит другую роль; это проверка на случай, если cookie роли ещё нет. Данные защищает Laravel
  if (me.role !== "owner") {
    return <p className="rounded-xl border border-line bg-surface p-8 text-center text-muted">Эта страница доступна только роли Owner.</p>;
  }

  const params = await searchParams;
  const filters = { user: first(params.user), action: first(params.action), page: first(params.page) };
  const log = await getActivity(filters);
  if (!log) {
    return <p className="text-danger">Не удалось загрузить журнал.</p>;
  }

  // Ссылка на другую страницу журнала с теми же фильтрами
  const pageHref = (page: number) => {
    const q = new URLSearchParams(Object.entries({ ...filters, page: String(page) }).filter(([, v]) => v));
    return `/dashboard/admin/activity?${q}`;
  };

  return (
    <>
      <form
        method="get"
        role="search"
        aria-label="Фильтры журнала"
        className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-[1fr_1fr_auto]"
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Пользователь</span>
          <select name="user" defaultValue={filters.user} className={inputClass}>
            <option value="">Все</option>
            {log.filters.users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Действие</span>
          <select name="action" defaultValue={filters.action} className={inputClass}>
            <option value="">Все</option>
            {log.filters.actions.map((a) => (
              <option key={a.value} value={a.value}>{a.label}</option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover">
            Показать
          </button>
          <Link href="/dashboard/admin/activity" className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-accent hover:text-accent-fg">
            Сбросить
          </Link>
        </div>
      </form>

      <p className="text-sm text-muted" aria-live="polite">Записей: {log.total}</p>

      {log.data.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-strong p-8 text-center text-muted">Записей нет.</p>
      ) : (
        <ol className="flex flex-col divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {log.data.map((entry) => (
            <Entry key={entry.id} entry={entry} />
          ))}
        </ol>
      )}

      {log.last_page > 1 && (
        <nav aria-label="Страницы журнала" className="flex items-center justify-between text-sm">
          {log.page > 1 ? (
            <Link href={pageHref(log.page - 1)} className="font-medium text-primary hover:underline">← Новее</Link>
          ) : <span />}
          <span className="text-muted">Страница {log.page} из {log.last_page}</span>
          {log.page < log.last_page ? (
            <Link href={pageHref(log.page + 1)} className="font-medium text-primary hover:underline">Старее →</Link>
          ) : <span />}
        </nav>
      )}
    </>
  );
}

// Одна строка журнала: время, кто, метка действия, описание
function Entry({ entry }: { entry: ActivityEntry }) {
  const fields = Array.isArray(entry.meta?.fields) ? (entry.meta.fields as string[]) : [];

  return (
    <li className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      {/* Время сервера (UTC) — как записал Laravel */}
      <time dateTime={entry.created_at} className="shrink-0 font-mono text-xs text-muted sm:w-40">
        {entry.created_at}
      </time>
      <span className="shrink-0 text-sm font-medium sm:w-44">{entry.user?.name ?? "Неизвестный"}</span>
      <span className={`shrink-0 self-start rounded-full px-2 py-0.5 text-xs font-medium sm:self-auto ${actionClass(entry.action)}`}>
        {entry.action_label}
      </span>
      <span className="text-sm">
        {entry.description}
        {fields.length > 0 && <span className="text-muted"> (поля: {fields.join(", ")})</span>}
      </span>
    </li>
  );
}
