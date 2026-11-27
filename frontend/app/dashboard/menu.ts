// Меню кабинета в одном месте: какие разделы есть и каким ролям они доступны.
// Новый раздел = одна строка здесь. Без поля roles раздел видят все вошедшие.

export type MenuItem = { href: string; label: string; icon: string };
export type MenuGroup = { title: string; items: MenuItem[] };

type MenuConfig = { title: string; roles?: string[]; items: MenuItem[] }[];

const MENU: MenuConfig = [
  {
    title: "Инструменты",
    items: [
      { href: "/dashboard", label: "Главная", icon: "⌂" },
      { href: "/dashboard/tools", label: "AI-инструменты", icon: "▦" },
      { href: "/dashboard/tools/new", label: "Добавить инструмент", icon: "+" },
    ],
  },
  {
    title: "Аккаунт",
    items: [{ href: "/dashboard/profile", label: "Профиль", icon: "◉" }],
  },
  {
    title: "Администрирование",
    roles: ["owner"], // только владелец
    items: [
      { href: "/dashboard/admin/tools", label: "Модерация инструментов", icon: "✓" },
      { href: "/dashboard/admin/activity", label: "Журнал активности", icon: "≡" },
      { href: "/dashboard/users", label: "Пользователи и роли", icon: "⚙" },
    ],
  },
];

// Разделы, доступные роли: группы с roles, где этой роли нет, выпадают целиком
export function menuForRole(role: string): MenuGroup[] {
  return MENU.filter((group) => !group.roles || group.roles.includes(role)).map(({ title, items }) => ({
    title,
    items,
  }));
}
