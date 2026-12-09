import Link from "next/link";
import { Suspense } from "react";
import { getStats, getTools } from "@/lib/api";
import { Toast } from "@/app/components/toast";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader } from "./page-header";
import { ToolCard } from "./tools/tool-card";

// Страница после входа: http://localhost:3000/dashboard
// Короткая сводка: сколько всего инструментов, сколько для твоей роли, последние добавленные
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      {/* Suspense: пока Laravel отвечает, показываем «Загрузка…» */}
      <Suspense fallback={<p className="text-muted">Загрузка…</p>}>
        <Overview searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Overview({ searchParams }: { searchParams: SearchParams }) {
  const user = await getCurrentUser();
  // proxy.ts присылает сюда с ?denied=1, если раздел не для этой роли
  const denied = (await searchParams).denied === "1";
  // Все инструменты, инструменты для роли пользователя и категории — параллельно
  const [counts, latestAll, forMyRole, myTools] = await Promise.all([
    getStats(),                  // счётчики из кеша Redis
    getTools({ per_page: "3" }),                // 3 последних одобренных (Laravel отдаёт новые первыми)
    getTools({ role: user.role, per_page: "1" }), // нужно только число — total
    getTools({ mine: "1", per_page: "1" }),       // свои в любом статусе — тоже только число
  ]);
  const mine = myTools.total;
  const latest = latestAll.tools;

  const stats = [
    { label: "Всего инструментов", value: counts.approved, href: "/dashboard/tools" },
    { label: `Для роли ${user.role_label}`, value: forMyRole.total, href: `/dashboard/tools?role=${user.role}` },
    { label: "Добавлено тобой", value: mine, href: "/dashboard/profile" },
    { label: "Категорий", value: counts.categories, href: "/dashboard/tools" },
  ];

  return (
    <>
      {denied && (
        <Toast variant="warning" clearParams={["denied"]} message="Нет доступа: этот раздел только для Owner." />
      )}
      <PageHeader
        title={`Добро пожаловать, ${user.name}!`}
        subtitle={`Твоя роль: ${user.role_label}. Здесь — сводка по общим AI-инструментам.`}
        action={{ href: "/dashboard/tools/new", label: "+ Добавить инструмент" }}
      />

      {/* Плитки с цифрами: каждая — ссылка на нужный список */}
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <li key={stat.label}>
            <Link
              href={stat.href}
              className="flex h-full flex-col gap-1 rounded-xl border border-line bg-surface p-4 hover:border-primary"
            >
              <span className="text-3xl font-semibold">{stat.value}</span>
              <span className="text-sm text-muted">{stat.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section className="flex flex-col gap-4" aria-labelledby="latest-title">
        <div className="flex items-center justify-between">
          <h2 id="latest-title" className="text-lg font-semibold">Недавно добавленные</h2>
          <Link href="/dashboard/tools" className="text-sm font-medium text-primary hover:underline">
            Все инструменты →
          </Link>
        </div>
        {latest.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-strong p-8 text-center text-muted">
            Пока пусто — добавь первый инструмент.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {latest.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
