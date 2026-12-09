"use client";
// Форма «Новый пользователь». Клиентский компонент: показывает ошибки и «Создаём…»

import { useActionState } from "react";
import { createUser, type UserFormState } from "@/app/actions/users";
import type { Role } from "@/lib/api";
import { inputClass } from "../../form-utils";

const initialState: UserFormState = { attempt: 0, error: null, fieldErrors: {}, values: {} };

export function CreateUserForm({ roles }: { roles: Role[] }) {
  const [state, formAction, pending] = useActionState(createUser, initialState);
  const v = state.values;
  const err = state.fieldErrors;

  return (
    // key: после неудачной отправки форма рисуется заново — с введёнными значениями и ошибками
    <form
      key={state.attempt}
      action={formAction}
      aria-labelledby="new-user-title"
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 sm:p-6"
    >
      <h2 id="new-user-title" className="text-lg font-semibold">Новый пользователь</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Имя *" error={err.name}>
          <input name="name" required maxLength={255} defaultValue={v.name} className={inputClass} />
        </Field>
        <Field label="Email *" error={err.email}>
          <input name="email" type="email" required maxLength={255} autoComplete="off" defaultValue={v.email} className={inputClass} />
        </Field>
        <Field label="Роль *" error={err.role_id}>
          <select name="role_id" required defaultValue={v.role_id ?? ""} className={inputClass}>
            <option value="" disabled>Выбери роль</option>
            {roles.map((role) => (
              <option key={role.id} value={role.id}>{role.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Пароль * (от 8 символов, буквы и цифры)" error={err.password}>
          <input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={inputClass} />
        </Field>
      </div>
      <p className="text-sm text-muted">Пароль передай сотруднику сам.</p>

      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error} Пароль введи заново.
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-lg bg-primary px-6 py-2.5 font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
      >
        {pending ? "Создаём…" : "Создать"}
      </button>
    </form>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm">{label}</span>
      {children}
      {error && <span className="text-sm text-danger">{error}</span>}
    </label>
  );
}
