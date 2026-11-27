import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { ComingSoon } from "../coming-soon";

// Только для owner. Меню прячет пункт от других ролей, но адрес можно набрать вручную,
// поэтому роль проверяем и здесь
export default function UsersPage() {
  return (
    <Suspense fallback={<p className="p-8">Загрузка…</p>}>
      <OwnerOnly />
    </Suspense>
  );
}

async function OwnerOnly() {
  const user = await getCurrentUser();

  if (user.role !== "owner") {
    return (
      <main id="content" tabIndex={-1} className="flex flex-1 flex-col items-center justify-center p-8 text-center">
        <h1 className="text-2xl font-semibold">Нет доступа</h1>
        <p className="text-muted">Эта страница доступна только роли Owner.</p>
      </main>
    );
  }

  return <ComingSoon title="Пользователи и роли" />;
}
