"use client";
// Форма нового комментария. Клиентская — чтобы показать ошибку и не потерять введённый текст

import { useActionState } from "react";
import { addComment, type CommentFormState } from "@/app/actions/feedback";
import { inputClass } from "../../form-utils";

const initialState: CommentFormState = { attempt: 0, error: null, body: "" };

export function CommentForm({ toolId }: { toolId: number }) {
  const [state, formAction, pending] = useActionState(addComment, initialState);

  return (
    // key: после неудачной попытки форма перерисуется с введённым текстом
    <form key={state.attempt} action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="tool_id" value={toolId} />
      <label className="flex flex-col gap-1">
        <span className="text-sm">Новый комментарий</span>
        <textarea name="body" required maxLength={2000} rows={3} defaultValue={state.body} className={inputClass} />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
      >
        {pending ? "Отправляем…" : "Отправить"}
      </button>
    </form>
  );
}
