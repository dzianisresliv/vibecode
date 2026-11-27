import { Suspense } from "react";
import { getCategories, getRoles } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader } from "../../page-header";
import { ToolForm } from "./tool-form";

// Страница «Добавить инструмент»: http://localhost:3000/dashboard/tools/new
// Добавлять может любой вошедший (урок: «Всеки логнат потребител може да въвежда нов тул»)
export default function NewToolPage() {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <PageHeader
        title="Добавить инструмент"
        subtitle="Поля со звёздочкой обязательны. Остальное можно дописать позже."
      />
      <Suspense fallback={<p className="text-muted">Загрузка формы…</p>}>
        <FormWithData />
      </Suspense>
    </main>
  );
}

// Сначала проверяем вход, потом берём из Laravel роли и категории для чекбоксов
async function FormWithData() {
  await getCurrentUser();
  const [roles, categories] = await Promise.all([getRoles(), getCategories()]);
  return <ToolForm roles={roles} categories={categories} />;
}
