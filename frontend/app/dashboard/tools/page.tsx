import Link from "next/link";
import { Suspense } from "react";
import { getCategories, getRoles, getTags, getTools, type ToolFilters } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { Toast } from "@/app/components/toast";
import { PageHeader } from "../page-header";
import { ToolCard } from "./tool-card";
import { first, inputClass } from "../form-utils";
import { pageParam, Pagination } from "../pagination";

// Страница «AI-инструменты»: http://localhost:3000/dashboard/tools
// Список с фильтрами по роли, категории, названию и тегу (урок День 7).
// Фильтры живут в адресе: /dashboard/tools?role=qa&tag=ide — такую ссылку можно отправить коллеге.

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function ToolsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <PageHeader
        title="AI-инструменты"
        subtitle="Инструменты, которыми делятся команды. Отфильтруй по своей роли или тегу."
        action={{ href: "/dashboard/tools/new", label: "+ Добавить инструмент" }}
      />
      {/* Адрес страницы (searchParams) читаем внутри Suspense — так требует Next.js 16 с cacheComponents */}
      <Suspense fallback={<p className="text-muted">Загрузка списка…</p>}>
        <ToolsWithFilters searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// Из адреса берём только строки: ?tag=a&tag=b превратится в первую «a»
async function ToolsWithFilters({ searchParams }: { searchParams: SearchParams }) {
  await getCurrentUser(); // не вошёл → на /login
  const params = await searchParams;

  const filters: ToolFilters = {
    role: first(params.role),
    category: first(params.category),
    name: first(params.name).trim(),
    tag: first(params.tag),
  };
  const page = pageParam(first(params.page));

  // Справочники для выпадающих списков и сам список — параллельно, одним ожиданием
  const [roles, categories, tags, result] = await Promise.all([
    getRoles(),
    getCategories(),
    getTags(),
    getTools({ ...filters, page }),
  ]);
  const tools = result.tools;

  return (
    <>
      {first(params.deleted) && <Toast message="Инструмент удалён." clearParams={["deleted"]} />}
      {/* Обычная форма GET: «Показать» меняет адрес на ?role=…&category=… и страница перерисовывается.
          На телефоне поля идут столбиком, на планшете — по два, на компьютере — в одну строку */}
      <form
        method="get"
        role="search"
        aria-label="Фильтры инструментов"
        className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]"
      >
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Название</span>
          <input name="name" defaultValue={filters.name} placeholder="например, cur" className={inputClass} />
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

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Категория</span>
          <select name="category" defaultValue={filters.category} className={inputClass}>
            <option value="">Все</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name} ({category.tools_count ?? 0})
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium">Тег</span>
          <select name="tag" defaultValue={filters.tag} className={inputClass}>
            <option value="">Все</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.name}>{tag.name}</option>
            ))}
          </select>
        </label>

        <div className="flex items-end gap-2">
          <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover">
            Показать
          </button>
          <Link href="/dashboard/tools" className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-accent hover:text-accent-fg">
            Сбросить
          </Link>
        </div>
      </form>

      {/* Заголовок для экранного диктора: h1 → h2 «Результаты» → h3 в карточках, без пропуска уровня */}
      <h2 className="sr-only">Результаты</h2>
      <p className="text-sm text-muted" aria-live="polite">Найдено: {result.total}</p>

      {tools.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line-strong p-8 text-center text-muted">
          Ничего не найдено. Измени фильтры или{" "}
          <Link href="/dashboard/tools/new" className="font-medium text-primary hover:underline">добавь инструмент</Link>.
        </div>
      ) : (
        // Сетка: 1 колонка на телефоне, 2 — на планшете, 3 — на широком экране
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tools.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </ul>
      )}
      <Pagination page={result.page} lastPage={result.lastPage} params={filters as Record<string, string>} path="/dashboard/tools" />
    </>
  );
}
