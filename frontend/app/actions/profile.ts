"use server";
// Серверные действия профиля: сменить своё имя и пароль. Кого менять — Laravel берёт из токена.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api } from "@/lib/api";

export type ProfileFormState = {
  attempt: number;
  error: string | null;
  fieldErrors: Record<string, string>;
  name?: string; // введённое имя — вернуть в поле (пароли не возвращаем)
};

// Первая ошибка каждого поля из ответа Laravel 422
async function errorsFrom(res: Response): Promise<Record<string, string>> {
  const body = await res.json();
  return Object.fromEntries(
    Object.entries(body.errors ?? {}).map(([field, messages]) => [field, (messages as string[])[0]]),
  );
}

export async function updateName(prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const name = String(formData.get("name") ?? "").trim();
  const res = await api("/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  if (res.status === 422) return { attempt: prev.attempt + 1, error: null, fieldErrors: await errorsFrom(res), name };
  if (!res.ok) return { attempt: prev.attempt + 1, error: "Не получилось сохранить. Попробуй ещё раз.", fieldErrors: {}, name };
  // Имя есть в шапке (общий макет кабинета) — просим Next.js перерисовать и макет, не только страницу
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/profile?done=name");
}

export async function changePassword(prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const res = await api("/profile/password", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      current_password: String(formData.get("current_password") ?? ""),
      password: String(formData.get("password") ?? ""),
      password_confirmation: String(formData.get("password_confirmation") ?? ""),
    }),
  });
  if (res.status === 422) return { attempt: prev.attempt + 1, error: null, fieldErrors: await errorsFrom(res) };
  if (res.status === 429) {
    return { attempt: prev.attempt + 1, error: "Слишком много попыток. Подожди минуту.", fieldErrors: {} };
  }
  if (!res.ok) return { attempt: prev.attempt + 1, error: "Не получилось сменить пароль. Попробуй ещё раз.", fieldErrors: {} };
  redirect("/dashboard/profile?done=password");
}
