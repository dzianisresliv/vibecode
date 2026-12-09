// Запросы к Laravel с токеном вошедшего пользователя. Работает только на сервере Next.js.
import { API_URL, getToken } from "@/lib/auth";

export type Role = { id: number; slug: string; name: string };
export type Category = { id: number; name: string; tools_count?: number }; // tools_count — одобренных в категории
export type Tag = { id: number; name: string };

// Инструмент так, как его отдаёт Laravel (ToolResource)
export type Tool = {
  id: number;
  name: string;
  url: string;
  description: string;
  author: { id: number; name: string };
  roles: Role[];
  categories: Category[];
  tags: string[];
  images: { id: number; url: string }[];
  status: ToolStatus;                                // модерация: ждёт / одобрен / отклонён
  reviewed_by: { id: number; name: string } | null; // кто проверил
  rejection_reason: string | null;                   // причина отказа (видят автор и Owner)
  documentation_url: string | null;
  documentation: string | null;
  usage: string | null;
  examples: string | null;
  rating_avg: number | null;     // средняя оценка 1–5 (null — оценок нет)
  rating_count: number | null;   // сколько оценок
  comments_count: number | null; // сколько комментариев
  my_rating: number | null;      // моя оценка (null — не оценивал)
};

// Комментарий к инструменту
export type ToolComment = {
  id: number;
  body: string;
  author: { id: number; name: string };
  created_at: string;
};

// Один инструмент. null — нет такого или нельзя смотреть (Laravel ответил 404)
export async function getTool(id: string): Promise<Tool | null> {
  const res = await api(`/tools/${encodeURIComponent(id)}`);
  if (!res.ok) return null;
  return (await res.json()).data;
}

// Комментарии инструмента, новые сверху
export async function getComments(id: number): Promise<ToolComment[]> {
  const res = await api(`/tools/${id}/comments`);
  return res.ok ? res.json() : [];
}

export type ToolStatus = "pending" | "approved" | "rejected";

// Подписи статусов для экрана
export const STATUS_LABELS: Record<ToolStatus, string> = {
  pending: "На проверке",
  approved: "Одобрен",
  rejected: "Отклонён",
};

// Фильтры списка: роль (slug), категория (id), часть названия, тег
// mine=1 — только свои, в любом статусе (профиль); status — только в админке
export type ToolFilters = {
  role?: string;
  category?: string;
  name?: string;
  tag?: string;
  mine?: string;
  status?: string;
  page?: string;     // номер страницы, с 1
  per_page?: string; // сколько на странице (Laravel: по умолчанию 12, не больше 50)
};

// Одна страница списка: инструменты + сколько всего и сколько страниц
export type ToolPage = { tools: Tool[]; total: number; page: number; lastPage: number };

// fetch к Laravel: адрес /api/... + токен из cookie + ответ всегда JSON
export async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const token = await getToken();
  return fetch(`${API_URL}/api${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
  });
}

// Справочники для формы: все роли и все категории
export async function getRoles(): Promise<Role[]> {
  const res = await api("/roles");
  return res.ok ? res.json() : [];
}

export async function getCategories(): Promise<Category[]> {
  const res = await api("/categories");
  return res.ok ? res.json() : [];
}

// Счётчики из кеша Redis: одобрено, ждут проверки, категорий
export type Stats = { approved: number; pending: number; categories: number };

export async function getStats(): Promise<Stats> {
  const res = await api("/stats");
  return res.ok ? res.json() : { approved: 0, pending: 0, categories: 0 };
}

export async function getTags(): Promise<Tag[]> {
  const res = await api("/tags");
  return res.ok ? res.json() : [];
}

// Список инструментов (одна страница). Пустые фильтры не отправляем — Laravel их тогда не применяет
export async function getTools(filters: ToolFilters): Promise<ToolPage> {
  return fetchTools("/tools", filters);
}

// Админка (только Owner): все пользователи — активные первыми, по имени
export type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: string;        // owner, qa…
  role_label: string;  // Owner, QA…
  two_factor_enabled: boolean;
  disabled: boolean;   // вход отключён Owner
  tools_count: number;
  created_at: string;
};

export async function getAdminUsers(): Promise<AdminUser[]> {
  const res = await api("/admin/users");
  return res.ok ? (await res.json()).data : [];
}

// Админка (только Owner): все инструменты в любом статусе
export async function getAdminTools(filters: ToolFilters): Promise<ToolPage> {
  return fetchTools("/admin/tools", filters);
}

async function fetchTools(path: string, filters: ToolFilters): Promise<ToolPage> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) query.set(key, value);
  }
  const res = await api(`${path}?${query}`);
  if (!res.ok) return { tools: [], total: 0, page: 1, lastPage: 1 };
  // Laravel отдаёт страницу так: { data: [...], meta: { total, current_page, last_page } }
  const body = await res.json();
  // Страница дальше последней (например, одобрили последний ждущий на странице 3) — показываем последнюю
  if (body.data.length === 0 && body.meta.current_page > body.meta.last_page) {
    return fetchTools(path, { ...filters, page: String(body.meta.last_page) });
  }
  return { tools: body.data, total: body.meta.total, page: body.meta.current_page, lastPage: body.meta.last_page };
}

// Журнал активности (только Owner)
export type ActivityEntry = {
  id: number;
  user: { id: number; name: string } | null;
  action: string;
  action_label: string;
  description: string;
  meta: Record<string, unknown> | null;
  ip: string | null;
  created_at: string;
};

export type ActivityPage = {
  data: ActivityEntry[];
  page: number;
  last_page: number;
  total: number;
  filters: { users: { id: number; name: string }[]; actions: { value: string; label: string }[] };
};

export async function getActivity(filters: { user?: string; action?: string; page?: string }): Promise<ActivityPage | null> {
  const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);
  const res = await api(`/admin/activity?${query}`);
  return res.ok ? res.json() : null;
}
