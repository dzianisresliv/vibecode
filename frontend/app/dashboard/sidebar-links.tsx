"use client";
// Ссылки меню. Клиентский компонент, чтобы знать текущий адрес и подсветить активный пункт

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { MenuGroup } from "./menu";

export function SidebarLinks({ groups, roleLabel }: { groups: MenuGroup[]; roleLabel: string }) {
  const pathname = usePathname();
  // На телефоне меню свёрнуто под кнопку «Меню», на экране шире 640px (sm) — всегда открыто
  const [open, setOpen] = useState(false);
  const current = groups.flatMap((g) => g.items).find((item) => item.href === pathname);

  return (
    <>
      {/* Кнопка видна только на телефоне (sm:hidden). aria-expanded — диктор скажет «развёрнуто/свёрнуто» */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="dashboard-menu"
        className="flex w-full items-center justify-between rounded-lg border border-line-strong px-3 py-2.5 text-sm font-medium sm:hidden"
      >
        <span>
          <span aria-hidden="true">☰ </span>Меню{current && <span className="text-muted"> · {current.label}</span>}
        </span>
        <span aria-hidden="true">{open ? "▲" : "▼"}</span>
      </button>

    <nav
      id="dashboard-menu"
      aria-label="Меню кабинета"
      className={`${open ? "flex" : "hidden"} mt-4 flex-col gap-5 sm:mt-0 sm:flex`}
    >
      {/* Под какой ролью ты сейчас — от неё зависит, какие разделы видны */}
      <p className="text-xs text-muted">
        Роль: <span className="rounded-full bg-accent px-2 py-0.5 font-medium text-accent-fg">{roleLabel}</span>
      </p>

      {groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-1">
          {/* Название группы — подпись к списку (aria-labelledby), а не заголовок страницы */}
          <p id={`menu-${group.title}`} className="px-3 text-xs font-semibold uppercase tracking-wide text-muted">
            {group.title}
          </p>
          <ul aria-labelledby={`menu-${group.title}`} className="flex flex-col gap-1">
            {group.items.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    // aria-current: экранный диктор скажет «текущая страница»
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpen(false)} // на телефоне после выбора пункта меню сворачивается
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${
                      active ? "bg-accent font-medium text-accent-fg" : "text-muted hover:bg-accent hover:text-accent-fg"
                    }`}
                  >
                    <span aria-hidden="true" className="w-4 text-center">{item.icon}</span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
    </>
  );
}
