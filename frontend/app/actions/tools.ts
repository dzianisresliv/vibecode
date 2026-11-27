"use server";
// Серверное действие формы «Добавить инструмент»: собирает поля и отправляет их в Laravel.

import { redirect } from "next/navigation";
import { api } from "@/lib/api";

// Что форма показывает после неудачной отправки
export type ToolFormState = {
  attempt: number;                     // номер попытки — чтобы форма перерисовалась с введёнными значениями
  error: string | null;                // общая ошибка (над кнопкой)
  fieldErrors: Record<string, string>; // ошибки конкретных полей от Laravel
  values: Record<string, string | string[]>; // что ввёл пользователь — вернуть в поля
};

const TEXT_FIELDS = ["name", "url", "documentation_url", "documentation", "description", "usage", "examples"];

export async function createTool(prev: ToolFormState, formData: FormData): Promise<ToolFormState> {
  // Текстовые поля: пустую строку отправляем как null («не заполнено»)
  const text: Record<string, string | null> = {};
  for (const field of TEXT_FIELDS) {
    const value = String(formData.get(field) ?? "").trim();
    text[field] = value === "" ? null : value;
  }

  // Чекбоксы ролей и категорий приходят списком номеров
  const roleIds = formData.getAll("role_ids").map(Number);
  const categoryIds = formData.getAll("category_ids").map(Number);
  // Теги — одной строкой через запятую: «ide, бесплатный» → ["ide", "бесплатный"]
  const tagsText = String(formData.get("tags") ?? "");
  const tags = tagsText.split(",").map((t) => t.trim()).filter(Boolean);
  const newCategory = String(formData.get("new_category") ?? "").trim();
  // Пустое поле файла браузер присылает как файл размером 0 — такие пропускаем
  const images = formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);

  // Если форма не прошла — вернуть всё введённое (кроме файлов: браузер не даёт вставить их обратно)
  const fail = (error: string | null, fieldErrors: Record<string, string> = {}): ToolFormState => ({
    attempt: prev.attempt + 1,
    error,
    fieldErrors,
    values: {
      ...Object.fromEntries(TEXT_FIELDS.map((f) => [f, String(formData.get(f) ?? "")])),
      role_ids: roleIds.map(String),
      category_ids: categoryIds.map(String),
      tags: tagsText,
      new_category: newCategory,
    },
  });

  // 1. Новая категория (если вписали) — сначала создаём её в Laravel
  if (newCategory) {
    const res = await api("/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newCategory }),
    });
    if (res.status === 422) return fail(null, { new_category: "Такая категория уже есть — отметь её в списке." });
    if (!res.ok) return fail("Не получилось создать категорию. Попробуй ещё раз.");
    const category = await res.json();
    categoryIds.push(category.id);
  }

  // 2. Сам инструмент
  const res = await api("/tools", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...text, role_ids: roleIds, category_ids: categoryIds, tags }),
  });
  if (res.status === 422) {
    // Laravel вернул ошибки по полям: { errors: { url: ["..."] } } → берём первую ошибку каждого поля
    const body = await res.json();
    const fieldErrors = Object.fromEntries(
      Object.entries(body.errors ?? {}).map(([field, messages]) => [field, (messages as string[])[0]]),
    );
    return fail("Проверь поля, отмеченные красным.", fieldErrors);
  }
  if (!res.ok) return fail("Не получилось сохранить инструмент. Попробуй ещё раз.");
  const tool = (await res.json()).data;

  // 3. Скриншоты — отдельным запросом, уже к созданному инструменту
  if (images.length > 0) {
    const upload = new FormData();
    for (const image of images) upload.append("images[]", image);
    const imgRes = await api(`/tools/${tool.id}/images`, { method: "POST", body: upload });
    if (!imgRes.ok) {
      // Инструмент уже сохранён — не создаём его второй раз, просто сообщаем про картинки
      redirect(`/dashboard/profile?created=${tool.id}&images=failed`);
    }
  }

  // Всё сохранено — на страницу списка инструментов
  // Новый инструмент ждёт проверки Owner — в общем списке его ещё нет, поэтому ведём в профиль
  redirect(`/dashboard/profile?created=${tool.id}`);
}
