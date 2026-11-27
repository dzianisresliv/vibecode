import Link from "next/link";
import { Suspense } from "react";
import { getOptionalUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { Clock } from "./clock";

// Шапка сайта — видна на всех страницах (подключена в app/layout.tsx)
export function Header() {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3">
      <Link href="/" className="shrink-0 text-lg font-semibold">
        <span aria-hidden="true">🧰 </span>AI Tools<span className="hidden sm:inline"> Platform</span>
      </Link>
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        {/* Часы на телефоне прячем — места мало, а пользы мало */}
        <span className="hidden md:inline">
          <Clock />
        </span>
        {/* Кто вошёл, узнаём у Laravel — пока ждём, показываем пустое место */}
        <Suspense fallback={<span className="w-16" />}>
          <UserMenu />
        </Suspense>
      </div>
    </header>
  );
}

async function UserMenu() {
  const user = await getOptionalUser();

  if (!user) {
    return (
      <Link
        href="/login"
        className="rounded bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover"
      >
        Войти
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <Link href="/dashboard/profile" className="hover:underline">
        {/* На телефоне — только имя; роль и ID видны в меню и в профиле */}
        <span>{user.name}</span>
        <span className="hidden text-muted sm:inline"> · {user.role_label} · ID {user.id}</span>
      </Link>
      <form action={logout}>
        <button type="submit" className="rounded border border-line-strong px-3 py-1 hover:bg-accent">
          Выйти
        </button>
      </form>
    </div>
  );
}
