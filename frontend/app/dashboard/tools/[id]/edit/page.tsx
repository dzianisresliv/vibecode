import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCategories, getRoles, getTool } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader } from "../../../page-header";
import { ToolForm } from "../../new/tool-form";

// Страница «Изменить инструмент»: http://localhost:3000/dashboard/tools/5/edit
// Открыть может только автор и Owner. Это удобство — сохранение всё равно проверяет Laravel (403).

type Params = Promise<{ id: string }>;

export default function EditToolPage({ params }: { params: Params }) {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <PageHeader title="Изменить инструмент" subtitle="Поля со звёздочкой обязательны." />
      {/* Адрес и данные читаем внутри Suspense — так требует Next.js 16 с cacheComponents */}
      <Suspense fallback={<p className="text-muted">Загрузка формы…</p>}>
        <EditForm params={params} />
      </Suspense>
    </main>
  );
}

async function EditForm({ params }: { params: Params }) {
  const user = await getCurrentUser(); // не вошёл → на /login
  const { id } = await params;

  // Номер — только цифры: «5abc» или «..» в адрес запроса к API не попадут
  if (!/^\d+$/.test(id)) notFound();
  const [tool, roles, categories] = await Promise.all([getTool(id), getRoles(), getCategories()]);
  if (!tool) notFound();

  const isOwner = user.role === "owner";
  if (tool.author.id !== user.id && !isOwner) {
    return (
      <p className="text-sm text-muted">
        Менять этот инструмент может только автор или Owner.{" "}
        <Link href={`/dashboard/tools/${tool.id}`} className="text-primary hover:underline">
          Вернуться к инструменту
        </Link>
      </p>
    );
  }

  return (
    <>
      <Link href={`/dashboard/tools/${tool.id}`} className="self-start text-sm text-primary hover:underline">
        ← Отмена, к инструменту
      </Link>
      <ToolForm roles={roles} categories={categories} tool={tool} backToReview={!isOwner} />
    </>
  );
}
