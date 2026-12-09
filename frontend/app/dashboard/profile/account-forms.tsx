"use client";
// Блок «Имя и пароль» в профиле: две формы — сменить имя, сменить пароль.

import { cloneElement, useActionState, useId } from "react";
import { changePassword, updateName, type ProfileFormState } from "@/app/actions/profile";
import { inputClass } from "../form-utils";

const initial: ProfileFormState = { attempt: 0, error: null, fieldErrors: {} };
const buttonClass =
  "self-start rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50";

export function AccountForms({ name }: { name: string }) {
  const [nameState, nameAction, namePending] = useActionState(updateName, initial);
  const [passState, passAction, passPending] = useActionState(changePassword, initial);

  return (
    <section aria-labelledby="account-title" className="flex flex-col gap-6 rounded-xl border border-line bg-surface p-6">
      <h2 id="account-title" className="text-lg font-semibold">Имя и пароль</h2>

      <form key={`name-${nameState.attempt}`} action={nameAction} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field label="Имя" error={nameState.fieldErrors.name}>
          <input name="name" required maxLength={255} defaultValue={nameState.name ?? name} autoComplete="name" className={inputClass} />
        </Field>
        <button type="submit" disabled={namePending} className={buttonClass}>
          {namePending ? "Сохраняем…" : "Сохранить имя"}
        </button>
      </form>
      {nameState.error && <p role="alert" className="text-sm text-danger">{nameState.error}</p>}

      {/* key: после неудачной попытки поля паролей очищаются */}
      <form key={`pass-${passState.attempt}`} action={passAction} className="flex flex-col gap-3">
        <p className="text-sm text-muted">
          Новый пароль — от 8 символов, буквы и цифры. После смены другие входы (на других компьютерах) закроются.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Текущий пароль" error={passState.fieldErrors.current_password}>
            <input name="current_password" type="password" required autoComplete="current-password" className={inputClass} />
          </Field>
          <Field label="Новый пароль" error={passState.fieldErrors.password}>
            <input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={inputClass} />
          </Field>
          <Field label="Повтори новый пароль" error={passState.fieldErrors.password_confirmation}>
            <input name="password_confirmation" type="password" required maxLength={72} autoComplete="new-password" className={inputClass} />
          </Field>
        </div>
        {passState.error && <p role="alert" className="text-sm text-danger">{passState.error}</p>}
        <button type="submit" disabled={passPending} className={buttonClass}>
          {passPending ? "Меняем…" : "Сменить пароль"}
        </button>
      </form>
    </section>
  );
}

// Подпись + поле, ошибка — под ними, но вне <label>: иначе текст ошибки попал бы в название поля
// и экранный диктор читал бы «Новый пароль Новый пароль и повтор не совпадают»
function Field({ label, error, children }: { label: string; error?: string; children: React.ReactElement<{ "aria-describedby"?: string }> }) {
  const errorId = useId();
  return (
    <div className="flex flex-1 flex-col gap-1">
      <label className="flex flex-col gap-1">
        <span className="text-sm">{label}</span>
        {error ? cloneElement(children, { "aria-describedby": errorId }) : children}
      </label>
      {error && <span id={errorId} className="text-sm text-danger">{error}</span>}
    </div>
  );
}
