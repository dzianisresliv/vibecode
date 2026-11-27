import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { menuForRole } from "./menu";
import { SidebarLinks } from "./sidebar-links";

// Общий каркас всех страниц /dashboard/...: меню слева + содержимое справа
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex flex-1 flex-col sm:flex-row">
      <aside className="border-b border-line bg-surface p-4 sm:w-60 sm:border-b-0 sm:border-r">
        <Suspense fallback={<p className="text-sm text-muted">Загрузка меню…</p>}>
          <Sidebar />
        </Suspense>
      </aside>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}

// Пункты меню зависят от роли: список разделов и их роли — в menu.ts
async function Sidebar() {
  const user = await getCurrentUser();
  return <SidebarLinks groups={menuForRole(user.role)} roleLabel={user.role_label} />;
}
