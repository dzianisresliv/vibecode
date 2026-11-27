// Proxy (в Next.js 16 так называется middleware): срабатывает ДО открытия страницы.
// Быстрая проверка по cookie, без запроса к Laravel:
//   не вошёл → на /login; роль не подходит → на Dashboard с «Нет доступа».
// Это первый рубеж. Окончательно права проверяет Laravel (middleware role:owner) — cookie роли можно подделать,
// но данные админки без настоящей роли Laravel всё равно не отдаст.
import { NextResponse, type NextRequest } from "next/server";
import { ROLE_COOKIE, TOKEN_COOKIE, canAccess } from "@/lib/access";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(TOKEN_COOKIE)?.value;
  const role = request.cookies.get(ROLE_COOKIE)?.value;

  // Стартовая страница: вошёл → кабинет, не вошёл → вход
  if (pathname === "/") {
    return NextResponse.redirect(new URL(token ? "/dashboard" : "/login", request.url));
  }

  // Кабинет без входа → страница входа
  if (pathname.startsWith("/dashboard") && !token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Раздел не для этой роли → на Dashboard, там покажем «Нет доступа».
  // Роли в cookie нет (вошёл до этой правки) → решает проверка на самой странице
  if (role && !canAccess(pathname, role)) {
    return NextResponse.redirect(new URL("/dashboard?denied=1", request.url));
  }

  return NextResponse.next();
}

// Где запускать proxy: стартовая страница и кабинет. Картинки, стили, скрипты и /login сюда не попадают.
// (Правило «вошёл → с /login в кабинет» не ставим: с просроченным токеном вышла бы петля /login ↔ /dashboard)
export const config = {
  matcher: ["/", "/dashboard/:path*"],
};
