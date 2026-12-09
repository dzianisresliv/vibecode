"use server";
// Серверные действия формы инструмента: добавить, изменить, удалить.
// Права проверяет Laravel (менять и удалять — только автор и Owner); здесь — только отправка.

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

// Номер из формы — только целое положительное число, иначе в адрес API попало бы что угодно.
// Пусто → null (новый инструмент)
function positiveId(value: FormDataEntryValue | null): number | null {
  if (value === null || value === "") return null;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new Error("Неверный номер");
  return id;
}

// Добавить (нет tool_id) или изменить (есть tool_id) инструмент
export async function saveTool(prev: ToolFormState, formData: FormData): Promise<ToolFormState> {
  const editId = positiveId(formData.get("tool_id"));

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
  // При изменении: отмеченные «Удалить» скриншоты
  const removeImageIds = formData.getAll("remove_image_ids").map((v) => positiveId(v) as number);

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
      remove_image_ids: removeImageIds.map(String),
    },
  });

  // 0. Хотя бы одна роль и одна категория (отмеченная или новая). Окончательно проверяет Laravel,
  // здесь — чтобы не создать новую категорию зря, если форма всё равно не пройдёт
  const required: Record<string, string> = {};
  if (roleIds.length === 0) required.role_ids = "Отметь хотя бы одну роль.";
  if (categoryIds.length === 0 && !newCategory) required.category_ids = "Отметь хотя бы одну категорию или впиши новую.";
  if (Object.keys(required).length > 0) return fail("Проверь поля, отмеченные красным.", required);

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

  // 2. Сам инструмент: POST /tools — новый, PUT /tools/{id} — изменить
  const res = await api(editId ? `/tools/${editId}` : "/tools", {
    method: editId ? "PUT" : "POST",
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
  if (res.status === 403) return fail("Менять этот инструмент может только автор или Owner.");
  if (!res.ok) return fail("Не получилось сохранить инструмент. Попробуй ещё раз.");
  const tool = (await res.json()).data;

  // 3. Скриншоты: убрать отмеченные, загрузить новые. Инструмент уже сохранён — при ошибке
  // не возвращаем форму (повторная отправка изменила бы его второй раз), а сообщаем на следующей странице
  let imagesFailed = false;
  for (const imageId of removeImageIds) {
    const delRes = await api(`/tools/${tool.id}/images/${imageId}`, { method: "DELETE" });
    if (!delRes.ok) imagesFailed = true;
  }
  if (images.length > 0) {
    const upload = new FormData();
    for (const image of images) upload.append("images[]", image);
    const imgRes = await api(`/tools/${tool.id}/images`, { method: "POST", body: upload });
    if (!imgRes.ok) imagesFailed = true;
  }

  const imagesParam = imagesFailed ? "&images=failed" : "";
  // Изменённый — на его страницу. Новый ждёт проверки Owner, в общем списке его ещё нет — ведём в профиль
  if (editId) redirect(`/dashboard/tools/${tool.id}?feedback=updated${imagesParam}`);
  redirect(`/dashboard/profile?created=${tool.id}${imagesParam}`);
}

// Удалить инструмент (кнопка на его странице; подтверждение спрашивает браузер до отправки)
export async function deleteTool(formData: FormData) {
  const id = positiveId(formData.get("tool_id"));
  if (!id) throw new Error("Неверный номер");
  const res = await api(`/tools/${id}`, { method: "DELETE" });
  if (!res.ok) redirect(`/dashboard/tools/${id}?feedback=error`);
  redirect("/dashboard/tools?deleted=1");
}
