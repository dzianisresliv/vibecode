// Какие разделы каким ролям доступны — одна таблица для proxy.ts (проверка до открытия страницы).
// Ключ — начало адреса: "/dashboard/admin" закрывает и /dashboard/admin/tools, и всё внутри.
// Нет в таблице → раздел доступен любому вошедшему.
export const ROUTE_ROLES: Record<string, string[]> = {
  "/dashboard/admin": ["owner"],
  "/dashboard/users": ["owner"],
};

// Можно ли роли открыть адрес
export function canAccess(pathname: string, role: string): boolean {
  const rule = Object.entries(ROUTE_ROLES).find(
    ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  return !rule || rule[1].includes(role);
}

// Имена cookie: токен входа и роль (роль — только для быстрой проверки в proxy)
export const TOKEN_COOKIE = "auth_token";
export const ROLE_COOKIE = "auth_role";
