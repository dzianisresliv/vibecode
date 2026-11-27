"use server";
// Серверные действия страницы инструмента: оценка, новый комментарий, удаление комментария.
// Права проверяет Laravel; здесь — только отправка и возврат на страницу.

import { redirect } from "next/navigation";
import { api } from "@/lib/api";

export type CommentFormState = { attempt: number; error: string | null; body: string };

// Номер инструмента из формы — только целое число, иначе в адрес API попало бы что угодно
function toolId(formData: FormData): number {
  const id = Number(formData.get("tool_id"));
  if (!Number.isInteger(id) || id <= 0) throw new Error("Неверный инструмент");
  return id;
}

// Поставить или изменить оценку 1–5
export async function rateTool(formData: FormData) {
  const id = toolId(formData);
  const stars = Number(formData.get("stars"));
  const res = await api(`/tools/${id}/rating`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ stars }),
  });
  redirect(`/dashboard/tools/${id}?feedback=${res.ok ? "rated" : "error"}`);
}

// Добавить комментарий. Ошибку показываем в форме, введённый текст не теряем
export async function addComment(prev: CommentFormState, formData: FormData): Promise<CommentFormState> {
  const id = toolId(formData);
  const body = String(formData.get("body") ?? "").trim();
  if (!body) return { attempt: prev.attempt + 1, error: "Напиши текст комментария.", body };

  const res = await api(`/tools/${id}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body }),
  });
  if (res.status === 422) return { attempt: prev.attempt + 1, error: "Комментарий — до 2000 символов.", body };
  if (res.status === 429) return { attempt: prev.attempt + 1, error: "Слишком часто. Подожди минуту.", body };
  if (!res.ok) return { attempt: prev.attempt + 1, error: "Не получилось отправить. Попробуй ещё раз.", body };

  redirect(`/dashboard/tools/${id}?feedback=commented`);
}

// Удалить комментарий (автор комментария или Owner — проверяет Laravel)
export async function deleteComment(formData: FormData) {
  const id = toolId(formData);
  const commentId = Number(formData.get("comment_id"));
  const res = Number.isInteger(commentId)
    ? await api(`/tools/${id}/comments/${commentId}`, { method: "DELETE" })
    : null;
  redirect(`/dashboard/tools/${id}?feedback=${res?.ok ? "deleted" : "error"}`);
}
