import { Suspense } from "react";
import { setUserAccess, updateUser } from "@/app/actions/users";
import { Toast } from "@/app/components/toast";
import { getAdminUsers, getRoles, type AdminUser, type Role } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { PageHeader } from "../../page-header";
import { first, inputClass } from "../../form-utils";
import { CreateUserForm } from "./create-user-form";
import { ResetTwoFactorButton } from "./reset-two-factor-button";

// Админка «Пользователи»: http://localhost:3000/dashboard/admin/users
// Только Owner: создать пользователя, изменить имя и роль, отключить и включить вход.
// Пользователей не удаляем — их инструменты и комментарии остаются, вход просто закрывается.

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

// Сообщения после действий: ?done=created → «Пользователь создан»
const DONE: Record<string, { message: string; variant: "success" | "warning" }> = {
  created: { message: "Пользователь создан.", variant: "success" },
  updated: { message: "Изменения сохранены.", variant: "success" },
  disabled: { message: "Вход отключён. Пользователь вышел из системы.", variant: "success" },
  enabled: { message: "Вход снова включён.", variant: "success" },
  reset_2fa: { message: "2FA сброшена. Пользователь вышел — он войдёт по паролю и включит 2FA заново в профиле.", variant: "success" },
  self_role: { message: "Нельзя снять с себя роль Owner.", variant: "warning" },
  invalid: { message: "Имя обязательно — до 255 символов.", variant: "warning" },
  error: { message: "Не получилось. Обнови страницу и попробуй ещё раз.", variant: "warning" },
};

export default function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <PageHeader title="Пользователи" subtitle="Создавай учётные записи, меняй роли, отключай вход." />
      <Suspense fallback={<p className="text-muted">Загрузка…</p>}>
        <AdminUsers searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AdminUsers({ searchParams }: { searchParams: SearchParams }) {
  const me = await getCurrentUser();
  // Меню прячет страницу от других ролей, но адрес можно набрать руками — проверяем роль и здесь.
  // Главная защита — в Laravel (middleware role:owner): без неё данные не отдадутся
  if (me.role !== "owner") {
    return (
      <div className="rounded-xl border border-line bg-surface p-8 text-center">
        <h2 className="text-lg font-semibold">Нет доступа</h2>
        <p className="text-muted">Эта страница доступна только роли Owner.</p>
      </div>
    );
  }

  const done = DONE[first((await searchParams).done)];
  const [users, roles] = await Promise.all([getAdminUsers(), getRoles()]);

  return (
    <>
      {done && <Toast message={done.message} variant={done.variant} clearParams={["done"]} />}
      <CreateUserForm roles={roles} />

      <section aria-labelledby="users-title" className="flex flex-col gap-3">
        <h2 id="users-title" className="text-lg font-semibold">Все пользователи ({users.length})</h2>
        <ul className="flex flex-col gap-3">
          {users.map((user) => (
            <UserRow key={user.id} user={user} roles={roles} isMe={user.id === me.id} />
          ))}
        </ul>
      </section>
    </>
  );
}

function UserRow({ user, roles, isMe }: { user: AdminUser; roles: Role[]; isMe: boolean }) {
  return (
    <li
      className={`flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 ${user.disabled ? "opacity-70" : ""}`}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-medium">{user.email}</span>
        {isMe && <Badge>Это ты</Badge>}
        {user.disabled && <Badge>Вход отключён</Badge>}
        <span className="text-muted">
          · 2FA {user.two_factor_enabled ? "включена" : "выключена"} · инструментов: {user.tools_count} · с{" "}
          {user.created_at.slice(0, 10)}
        </span>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        {/* Имя и роль — одной формой */}
        <form action={updateUser} className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-end">
          <input type="hidden" name="user_id" value={user.id} />
          <label className="flex flex-1 flex-col gap-1">
            <span className="text-xs text-muted">Имя</span>
            <input name="name" required maxLength={255} defaultValue={user.name} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-muted">Роль</span>
            {/* Себе роль не меняем: снять с себя Owner запрещает и Laravel */}
            <select name="role_id" defaultValue={roleId(roles, user.role)} disabled={isMe} className={inputClass}>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>{role.name}</option>
              ))}
            </select>
            {/* disabled-поле браузер не отправляет — для себя передаём роль скрытым полем */}
            {isMe && <input type="hidden" name="role_id" value={roleId(roles, user.role)} />}
          </label>
          <button
            type="submit"
            aria-label={`Сохранить ${user.email}`}
            className="rounded-lg border border-line-strong px-4 py-2 text-sm font-medium hover:bg-accent"
          >
            Сохранить
          </button>
        </form>

        {/* Сброс 2FA — тем, у кого она включена. Себе — нет: свою 2FA выключают в профиле кодом */}
        {!isMe && user.two_factor_enabled && <ResetTwoFactorButton userId={user.id} email={user.email} />}

        {!isMe && (
          <form action={setUserAccess}>
            <input type="hidden" name="user_id" value={user.id} />
            <input type="hidden" name="access" value={user.disabled ? "enable" : "disable"} />
            <button
              type="submit"
              aria-label={`${user.disabled ? "Включить вход" : "Отключить вход"} ${user.email}`}
              className={`rounded-lg border px-4 py-2 text-sm font-medium ${
                user.disabled
                  ? "border-line-strong hover:bg-accent"
                  : "border-danger/40 text-danger hover:bg-danger/10"
              }`}
            >
              {user.disabled ? "Включить вход" : "Отключить вход"}
            </button>
          </form>
        )}
      </div>
    </li>
  );
}

function roleId(roles: Role[], slug: string): number | undefined {
  return roles.find((r) => r.slug === slug)?.id;
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-fg">{children}</span>;
}
