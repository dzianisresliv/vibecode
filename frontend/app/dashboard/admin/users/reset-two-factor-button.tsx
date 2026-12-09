"use client";
// Кнопка «Сбросить 2FA». Клиентский компонент — чтобы до отправки спросить подтверждение.

import { useFormStatus } from "react-dom";
import { resetUserTwoFactor } from "@/app/actions/users";
import { useHydrated } from "@/app/components/use-hydrated";

export function ResetTwoFactorButton({ userId, email }: { userId: number; email: string }) {
  return (
    <form
      action={resetUserTwoFactor}
      onSubmit={(event) => {
        const question = `Сбросить 2FA пользователю ${email}? Он выйдет из системы, войдёт по паролю и включит 2FA заново.`;
        if (!window.confirm(question)) event.preventDefault();
      }}
    >
      <input type="hidden" name="user_id" value={userId} />
      <SubmitButton email={email} />
    </form>
  );
}

function SubmitButton({ email }: { email: string }) {
  const { pending } = useFormStatus();
  const hydrated = useHydrated(); // до загрузки страницы кнопка неактивна — без подтверждения не сбросить
  return (
    <button
      type="submit"
      disabled={pending || !hydrated}
      aria-label={`Сбросить 2FA ${email}`}
      className="rounded-lg border border-line-strong px-4 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50"
    >
      {pending ? "Сбрасываем…" : "Сбросить 2FA"}
    </button>
  );
}
