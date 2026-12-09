// Всё про вход в одном месте: адрес Laravel, токен из cookie, текущий пользователь.
// Работает только на сервере Next.js — браузер этот код не видит.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const API_URL = process.env.API_URL;

// Имя cookie с токеном входа — общее с proxy.ts, поэтому живёт в lib/access.ts
import { TOKEN_COOKIE } from "@/lib/access";
export { TOKEN_COOKIE };

export type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  role_label: string;
  two_factor_enabled: boolean; // включена ли 2FA (Google Authenticator)
  recovery_codes_left: number; // сколько резервных кодов 2FA ещё не использовано
};

export async function getToken(): Promise<string | undefined> {
  return (await cookies()).get(TOKEN_COOKIE)?.value;
}

// Пользователь или null, если не вошёл. Для мест, где вход не обязателен (шапка сайта)
export async function getOptionalUser(): Promise<User | null> {
  const token = await getToken();
  if (!token) return null;

  const res = await fetch(`${API_URL}/api/user`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store",
  }).catch(() => null);
  if (!res || !res.ok) return null;

  const body = await res.json();
  return body.data;
}

// Текущий пользователь. Нет токена или Laravel его не принял — отправляем на /login
export async function getCurrentUser(): Promise<User> {
  const token = await getToken();
  if (!token) redirect("/login");

  const res = await fetch(`${API_URL}/api/user`, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) redirect("/login");

  const body = await res.json();
  return body.data;
}
