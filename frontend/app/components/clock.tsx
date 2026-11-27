"use client";
// Часы: работают в браузере и обновляются каждую секунду

import { useEffect, useState } from "react";

export function Clock() {
  // Сначала пусто: время берём только в браузере, иначе сервер и браузер
  // нарисуют разное время и React покажет ошибку несовпадения
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString("ru-RU"));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id); // остановить таймер, когда компонент убирают со страницы
  }, []);

  return <span className="font-mono text-sm text-muted tabular-nums">{time}</span>;
}
