"use server";
// Серверные действия (Server Actions): форма вызывает их, а выполняются они на сервере Next.js.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ROLE_COOKIE } from "@/lib/access";
import { API_URL, TOKEN_COOKIE, getToken } from "@/lib/auth";

// step: "password" — первый шаг (email + пароль), "code" — второй шаг (код Google Authenticator)
export type LoginState = { error: string | null; step: "password" | "code" };

// Пропуск на второй шаг держим в httpOnly cookie: браузерный JS его не видит, живёт 5 минут, как в Laravel
const CHALLENGE_COOKIE = "2fa_challenge";

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const res = await fetch(`${API_URL}/api/login`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      email: formData.get("email"),
      password: formData.get("password"),
    }),
  });

  if (res.status === 429) {
    return { error: "Слишком много попыток. Подожди минуту и попробуй снова.", step: "password" };
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    return { error: body?.message ?? "Не получилось войти. Попробуй ещё раз.", step: "password" };
  }

  const body = await res.json();

  // У пользователя включена 2FA: пароль верный, но вместо токена Laravel дал пропуск на второй шаг
  if (body.two_factor) {
    (await cookies()).set(CHALLENGE_COOKIE, body.challenge, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/login",
      maxAge: 60 * 5,
    });
    return { error: null, step: "code" };
  }

  await saveToken(body.token, body.user.role);
  redirect("/dashboard");
}

// Второй шаг входа: код из Google Authenticator + пропуск из cookie → токен
export async function loginWithCode(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const jar = await cookies();
  const challenge = jar.get(CHALLENGE_COOKIE)?.value;
  if (!challenge) {
    return { error: "Время на ввод кода вышло. Введи email и пароль заново.", step: "password" };
  }

  const res = await fetch(`${API_URL}/api/login/2fa`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ challenge, code: formData.get("code") }),
  });

  if (res.status === 429) {
    return { error: "Слишком много попыток. Подожди минуту и попробуй снова.", step: "code" };
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message: string = body?.errors?.code?.[0] ?? "Неверный код.";
    // «Время вышло» — пропуск больше не действует, возвращаем на ввод пароля
    const expired = message.startsWith("Время");
    if (expired) jar.delete({ name: CHALLENGE_COOKIE, path: "/login" });
    return { error: message, step: expired ? "password" : "code" };
  }

  const { token, user } = await res.json();
  jar.delete({ name: CHALLENGE_COOKIE, path: "/login" });
  await saveToken(token, user.role);
  redirect("/dashboard");
}

// Токен и роль — в httpOnly cookie: JavaScript в браузере их не читает (токен не украсть через XSS).
// Роль нужна proxy.ts для быстрой проверки «этот раздел не для тебя» без запроса к Laravel
async function saveToken(token: string, role: string) {
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8, // 8 часов, как у токена в Laravel
  };
  const jar = await cookies();
  jar.set(TOKEN_COOKIE, token, options);
  jar.set(ROLE_COOKIE, role, options);
}

export async function logout() {
  const token = await getToken();
  if (token) {
    // Просим Laravel удалить токен, чтобы им больше нельзя было воспользоваться
    await fetch(`${API_URL}/api/logout`, {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    }).catch(() => null);
  }
  const jar = await cookies();
  jar.delete(TOKEN_COOKIE);
  jar.delete(ROLE_COOKIE);
  redirect("/login");
}

// Одна точка входа для формы: на шаге «password» проверяем пароль, на шаге «code» — код.
// Кнопка «Назад» на шаге кода присылает back=1 — возвращаемся к паролю
export async function authenticate(prev: LoginState, formData: FormData): Promise<LoginState> {
  if (formData.get("back")) return { error: null, step: "password" };
  return prev.step === "code" ? loginWithCode(prev, formData) : login(prev, formData);
}
