import Link from "next/link";
import { Suspense } from "react";
import { reviewTool } from "@/app/actions/admin";
import { Toast } from "@/app/components/toast";
import { getAdminTools, getCategories, getRoles, getStats, STATUS_LABELS, type Tool, type ToolStatus } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader } from "../../page-header";
import { ToolCard } from "../../tools/tool-card";
import { first, inputClass } from "../../form-utils";
import { pageParam, Pagination } from "../../pagination";

// Админка «Модерация инструментов»: http://localhost:3000/dashboard/admin/tools
// Только Owner: все инструменты в любом статусе, фильтры по статусу, категории, роли, кнопки «Одобрить» / «Отклонить»

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const STATUSES: ToolStatus[] = ["pending", "approved", "rejected"];

export default function AdminToolsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <PageHeader title="Модерация инструментов" subtitle="Новые инструменты попадают в общий список только после одобрения." />
      <Suspense fallback={<p className="text-muted">Загрузка…</p>}>
        <AdminTools searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AdminTools({ searchParams }: { searchParams: SearchParams }) {
  const user = await getCurrentUser();
  // Меню прячет страницу от других ролей, но адрес можно набрать руками — проверяем роль и здесь.
  // Главная защита — в Laravel (middleware role:owner): без неё данные не отдадутся
  if (user.role !== "owner") {
    return (
      <div className="rounded-xl border border-line bg-surface p-8 text-center">
        <h2 className="text-lg font-semibold">Нет доступа</h2>
        <p className="text-muted">Эта страница доступна только роли Owner.</p>
      </div>
    );
  }

  const params = await searchParams;
  const filters = {
    status: first(params.status),
    category: first(params.category),
    role: first(params.role),
    name: first(params.name).trim(),
  };
  const [toolPage, roles, categories, stats] = await Promise.all([
    getAdminTools({ ...filters, page: pageParam(first(params.page)) }),
    getRoles(),
    getCategories(),
    getStats(), // счётчик «ждут проверки» — из кеша Redis, без учёта фильтров
  ]);

  const tools = toolPage.tools;
  // Адрес с текущими фильтрами — после «Одобрить» вернёмся сюда же
  const back = new URLSearchParams(
    Object.entries({ ...filters, page: toolPage.page > 1 ? String(toolPage.page) : "" }).filter(([, v]) => v),
  ).toString();
  const reviewed = first(params.reviewed);
  const result = first(params.result);
  const ok = result === "ok";

  return (
    <>
      {reviewed && (
        <Toast
          key={`${reviewed}-${first(params.result)}-${tools.length}`}
          variant={ok ? "success" : "warning"}
          clearParams={["reviewed", "result"]}
          message={
            result === "no_reason"
              ? "Напиши причину отказа (до 1000 символов) — её увидит автор."
              : !ok
                ? "Не получилось сохранить решение. Попробуй ещё раз."
                : reviewed === "approve"
                  ? "Инструмент одобрен."
                  : "Инструмент отклонён. Автор увидит причину."
          }
        />
      )}

      <p className="text-sm">
        Ждут проверки: <span className="rounded-full bg-accent px-2 py-0.5 font-medium text-accent-fg">{stats.pending}</span>
      </p>

      <form
        method="get"
        role="search"
        aria-label="Фильтры модерации"
        className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]"
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Название</span>
          <input name="name" defaultValue={filters.name} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Статус</span>
          <select name="status" defaultValue={filters.status} className={inputClass}>
            <option value="">Все</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>{STATUS_LABELS[status]}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Категория</span>
          <select name="category" defaultValue={filters.category} className={inputClass}>
            <option value="">Все</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Роль</span>
          <select name="role" defaultValue={filters.role} className={inputClass}>
            <option value="">Все</option>
            {roles.map((role) => (
              <option key={role.id} value={role.slug}>{role.name}</option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover">
            Показать
          </button>
          <Link href="/dashboard/admin/tools" className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-accent hover:text-accent-fg">
            Сбросить
          </Link>
        </div>
      </form>

      <h2 className="sr-only">Инструменты</h2>
      <p className="text-sm text-muted" aria-live="polite">Найдено: {toolPage.total}</p>

      {tools.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line-strong p-8 text-center text-muted">Ничего не найдено.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} footer={<ReviewButtons tool={tool} back={back} />} />
          ))}
        </ul>
      )}
      <Pagination page={toolPage.page} lastPage={toolPage.lastPage} params={filters} path="/dashboard/admin/tools" />
    </>
  );
}

// Кнопки решения под карточкой. Уже одобренный можно отклонить и наоборот — решение не окончательное.
// «Отклонить…» раскрывает поле причины (details — раскрывающийся блок без JavaScript)
function ReviewButtons({ tool, back }: { tool: Tool; back: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {tool.status === "approved" && <span className="text-xs text-muted">Одобрил: {tool.reviewed_by?.name ?? "—"}</span>}
        {tool.status === "rejected" && <span className="text-xs text-danger">Отклонил: {tool.reviewed_by?.name ?? "—"}</span>}
        {tool.status !== "approved" && (
          <form action={reviewTool} className="ml-auto">
            <input type="hidden" name="id" value={tool.id} />
            <input type="hidden" name="back" value={back} />
            <button
              type="submit"
              name="decision"
              value="approve"
              aria-label={`Одобрить ${tool.name}`}
              className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-on-primary hover:bg-primary-hover"
            >
              Одобрить
            </button>
          </form>
        )}
      </div>
      {tool.status !== "rejected" && (
        <details className="group">
          <summary
            aria-label={`Отклонить ${tool.name}`}
            className="w-fit cursor-pointer rounded-lg border border-danger px-3 py-1.5 text-sm font-medium text-danger hover:bg-accent"
          >
            Отклонить…
          </summary>
          <form action={reviewTool} className="mt-2 flex flex-col gap-2">
            <input type="hidden" name="id" value={tool.id} />
            <input type="hidden" name="back" value={back} />
            <label className="flex flex-col gap-1">
              <span className="text-sm">Причина отказа * (её увидит автор)</span>
              <textarea name="reason" required maxLength={1000} rows={3} className={inputClass} />
            </label>
            <button
              type="submit"
              name="decision"
              value="reject"
              className="self-start rounded-lg border border-danger px-3 py-1.5 text-sm font-medium text-danger hover:bg-accent"
            >
              Отклонить с причиной
            </button>
          </form>
        </details>
      )}
    </div>
  );
}
