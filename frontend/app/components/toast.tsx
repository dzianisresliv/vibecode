"use client";
// Toast — короткое всплывающее уведомление в углу экрана. Само исчезает через 5 секунд,
// можно закрыть крестиком. Используется для подтверждений: «Инструмент добавлен».

import { useEffect, useState } from "react";

type Variant = "success" | "warning";

const styles: Record<Variant, string> = {
  success: "border-success-fg/30 bg-success-bg text-success-fg",
  warning: "border-danger/30 bg-surface text-danger",
};

// clearParams — какие параметры адреса убрать после показа (по умолчанию ?created и &images от формы)
export function Toast({
  message,
  variant = "success",
  clearParams = ["created", "images"],
}: {
  message: string;
  variant?: Variant;
  clearParams?: string[];
}) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    // Убираем ?created=… из адреса: обновишь страницу — уведомление не покажется второй раз.
    // replaceState меняет только адрес, страницу заново не загружает (router.replace перерисовал бы
    // страницу без ?created — и уведомление пропало бы сразу)
    const url = new URL(window.location.href);
    for (const param of clearParams) url.searchParams.delete(param);
    window.history.replaceState(null, "", url);
    // Через 5 секунд прячем уведомление
    const timer = setTimeout(() => setVisible(false), 5000);
    return () => clearTimeout(timer); // ушёл со страницы раньше — таймер отменяем
    // eslint-disable-next-line react-hooks/exhaustive-deps -- адрес чистим один раз при появлении
  }, []);

  if (!visible) return null;

  return (
    // role="status": экранный диктор прочитает сообщение, не перебивая пользователя
    <div
      role="status"
      className={`fixed inset-x-4 bottom-4 z-50 flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg motion-safe:animate-[toast-in_200ms_ease-out] sm:left-auto sm:right-6 sm:bottom-6 sm:w-96 ${styles[variant]}`}
    >
      <span aria-hidden="true">{variant === "success" ? "✓" : "!"}</span>
      <p className="flex-1">{message}</p>
      <button
        type="button"
        onClick={() => setVisible(false)}
        aria-label="Закрыть уведомление"
        className="-m-1 rounded p-1 leading-none hover:bg-black/5"
      >
        ✕
      </button>
    </div>
  );
}
