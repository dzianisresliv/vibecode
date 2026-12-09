"use client";
// Клиентский компонент: работает в браузере, показывает ошибку и состояние «Входим…».
// Два шага: email + пароль → (если включена 2FA) код из Google Authenticator

import { useActionState } from "react";
import { authenticate, type LoginState } from "@/app/actions/auth";

const initialState: LoginState = { error: null, step: "password" };

const inputClass = "rounded-lg border border-line-strong bg-surface px-3 py-2";
const buttonClass =
  "rounded-lg bg-primary px-4 py-2 font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(authenticate, initialState);

  const error = state.error && (
    <p role="alert" className="text-sm text-danger">
      {state.error}
    </p>
  );

  // Шаг 2: код из приложения
  if (state.step === "code") {
    return (
      <form action={formAction} className="flex flex-col gap-4">
        <p className="text-sm text-muted">
          Пароль верный. Открой Google Authenticator на телефоне и введи 6-значный код для AI Tools Platform.
          Нет телефона под рукой — введи один из резервных кодов.
        </p>
        <label className="flex flex-col gap-1">
          <span className="text-sm">Код из приложения или резервный код</span>
          <input
            name="code"
            required
            autoFocus
            autoComplete="one-time-code"
            autoCapitalize="none"
            maxLength={13}
            placeholder="123456 или ab12c-3de4f"
            className={`${inputClass} text-center font-mono tracking-widest`}
          />
        </label>

        {error}

        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Проверяем…" : "Подтвердить"}
        </button>
        {/* formNoValidate: «Назад» срабатывает и с пустым полем кода */}
        <button type="submit" name="back" value="1" formNoValidate className="text-sm text-muted hover:underline">
          ← Ввести другой email
        </button>
      </form>
    );
  }

  // Шаг 1: email и пароль
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="text-sm">Email</span>
        <input name="email" type="email" required autoComplete="email" className={inputClass} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Пароль</span>
        <input name="password" type="password" required autoComplete="current-password" className={inputClass} />
      </label>

      {error}

      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Входим…" : "Войти"}
      </button>
    </form>
  );
}
