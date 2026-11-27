import { Suspense } from "react";

// Главная страница. Это серверный компонент: Next.js запрашивает данные
// у Laravel на сервере и отдаёт браузеру уже готовую страницу.

type Ping = {
  message: string;
  time: string;
};

async function getPing(): Promise<Ping | null> {
  try {
    // API_URL задан в frontend/.env.local: http://localhost:8000 — Laravel через Nginx в Docker
    const res = await fetch(`${process.env.API_URL}/api/ping`, { cache: "no-store" });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

export default function Home() {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
      <h1 className="text-3xl font-semibold">AI Tools Platform</h1>
      {/* Suspense: заголовок показывается сразу, ответ Laravel — когда придёт */}
      <Suspense fallback={<p>Спрашиваем Laravel…</p>}>
        <PingStatus />
      </Suspense>
    </main>
  );
}

async function PingStatus() {
  const ping = await getPing();

  return ping ? (
    <div className="rounded-lg border border-success-fg p-4 text-center">
      <p className="text-lg">{ping.message}</p>
      <p className="text-sm text-muted">Время на сервере Laravel: {ping.time}</p>
    </div>
  ) : (
    <p className="rounded-lg border border-danger p-4">
      Laravel не отвечает. Проверь, что контейнеры запущены: docker compose ps
    </p>
  );
}
