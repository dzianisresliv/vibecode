"use server";
// Серверные действия для 2FA в профиле: получить QR, подтвердить кодом, выключить кодом.

import { api } from "@/lib/api";

export type SetupResult = { qrSvg: string; secret: string } | { error: string };
export type CodeResult = { ok: true } | { error: string };

// Шаг 1: Laravel создаёт секрет и отдаёт QR-код (SVG) для Google Authenticator
export async function startTwoFactorSetup(): Promise<SetupResult> {
  const res = await api("/2fa/setup", { method: "POST" });
  if (!res.ok) return { error: await errorText(res) };
  const body = await res.json();
  return { qrSvg: body.qr_svg, secret: body.secret };
}

// Шаг 2: первый код из приложения — 2FA включается
export async function confirmTwoFactor(code: string): Promise<CodeResult> {
  return sendCode("/2fa/confirm", code);
}

// Выключить 2FA — тоже только с текущим кодом
export async function disableTwoFactor(code: string): Promise<CodeResult> {
  return sendCode("/2fa/disable", code);
}

async function sendCode(path: string, code: string): Promise<CodeResult> {
  const res = await api(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  return res.ok ? { ok: true } : { error: await errorText(res) };
}

// Понятный текст ошибки из ответа Laravel
async function errorText(res: Response): Promise<string> {
  if (res.status === 429) return "Слишком много попыток. Подожди минуту.";
  const body = await res.json().catch(() => null);
  return body?.errors?.code?.[0] ?? body?.message ?? "Что-то пошло не так. Попробуй ещё раз.";
}
