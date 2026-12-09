"use server";
// Серверные действия страницы «Пользователи» (только Owner — проверяет Laravel, middleware role:owner):
// создать пользователя, изменить имя и роль, отключить и включить вход.

import { redirect } from "next/navigation";
import { api } from "@/lib/api";

const PAGE = "/dashboard/admin/users";

// Что форма «Новый пользователь» показывает после неудачной отправки
export type UserFormState = {
  attempt: number;
  error: string | null;
  fieldErrors: Record<string, string>;
  values: Record<string, string>; // введённое (кроме пароля) — вернуть в поля
};

// Номер пользователя из формы — только целое положительное число
function userId(formData: FormData): number {
  const id = Number(formData.get("user_id"));
  if (!Number.isInteger(id) || id <= 0) throw new Error("Неверный пользователь");
  return id;
}

// Первая ошибка каждого поля из ответа Laravel 422: { errors: { email: ["..."] } }
async function errorsFrom(res: Response): Promise<Record<string, string>> {
  const body = await res.json();
  return Object.fromEntries(
    Object.entries(body.errors ?? {}).map(([field, messages]) => [field, (messages as string[])[0]]),
  );
}

export async function createUser(prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const values = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    role_id: String(formData.get("role_id") ?? ""),
  };
  const password = String(formData.get("password") ?? "");
  const fail = (error: string, fieldErrors: Record<string, string> = {}): UserFormState => ({
    attempt: prev.attempt + 1,
    error,
    fieldErrors,
    values,
  });

  const res = await api("/admin/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...values, role_id: Number(values.role_id), password }),
  });
  if (res.status === 422) return fail("Проверь поля, отмеченные красным.", await errorsFrom(res));
  if (!res.ok) return fail("Не получилось создать пользователя. Попробуй ещё раз.");

  redirect(`${PAGE}?done=created`);
}

// Изменить имя и роль (форма в строке пользователя)
export async function updateUser(formData: FormData) {
  const id = userId(formData);
  const res = await api(`/admin/users/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: String(formData.get("name") ?? "").trim(),
      role_id: Number(formData.get("role_id")),
    }),
  });
  if (res.status === 422) {
    const errors = await errorsFrom(res);
    redirect(`${PAGE}?done=${errors.role_id ? "self_role" : "invalid"}`);
  }
  redirect(`${PAGE}?done=${res.ok ? "updated" : "error"}`);
}

// Сбросить 2FA пользователю, который потерял телефон (подтверждение спрашивает браузер до отправки)
export async function resetUserTwoFactor(formData: FormData) {
  const id = userId(formData);
  const res = await api(`/admin/users/${id}/reset-2fa`, { method: "POST" });
  redirect(`${PAGE}?done=${res.ok ? "reset_2fa" : "error"}`);
}

// Отключить или включить вход
export async function setUserAccess(formData: FormData) {
  const id = userId(formData);
  const action = formData.get("access") === "enable" ? "enable" : "disable";
  const res = await api(`/admin/users/${id}/${action}`, { method: "POST" });
  redirect(`${PAGE}?done=${res.ok ? (action === "enable" ? "enabled" : "disabled") : "error"}`);
}
