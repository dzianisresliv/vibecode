"use client";
// Кнопка «Удалить инструмент». Клиентский компонент — чтобы до отправки спросить подтверждение.
// Отказался в окне подтверждения → форма не отправляется.

import { useFormStatus } from "react-dom";
import { deleteTool } from "@/app/actions/tools";

export function DeleteToolButton({ toolId, toolName }: { toolId: number; toolName: string }) {
  return (
    <form
      action={deleteTool}
      onSubmit={(event) => {
        if (!window.confirm(`Удалить «${toolName}» вместе со скриншотами, оценками и комментариями? Отменить нельзя.`)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="tool_id" value={toolId} />
      <SubmitButton />
    </form>
  );
}

// «Удаляем…», пока запрос идёт — второй раз не нажать
function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg border border-danger/40 px-4 py-2 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
    >
      {pending ? "Удаляем…" : "Удалить"}
    </button>
  );
}
