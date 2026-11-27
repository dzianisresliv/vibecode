"use client";
// Форма добавления инструмента. Клиентский компонент: показывает ошибки и «Сохраняем…»

import { useActionState } from "react";
import { createTool, type ToolFormState } from "@/app/actions/tools";
import type { Category, Role } from "@/lib/api";

const initialState: ToolFormState = { attempt: 0, error: null, fieldErrors: {}, values: {} };

const inputClass = "w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-base sm:text-sm";

export function ToolForm({ roles, categories }: { roles: Role[]; categories: Category[] }) {
  const [state, formAction, pending] = useActionState(createTool, initialState);
  const v = state.values;
  const err = state.fieldErrors;
  const checked = (field: string, id: number) =>
    Array.isArray(v[field]) && (v[field] as string[]).includes(String(id));

  return (
    // key: после неудачной отправки форма рисуется заново — с введёнными значениями и ошибками
    <form key={state.attempt} action={formAction} className="flex max-w-3xl flex-col gap-6">
      <Section title="Основное">
        <Field label="Название *" error={err.name}>
          <input name="name" required defaultValue={v.name as string} className={inputClass} />
        </Field>

        <Field label="Ссылка *" error={err.url}>
          <input name="url" type="url" required placeholder="https://" defaultValue={v.url as string} className={inputClass} />
        </Field>

        <Field label="Описание *" error={err.description}>
          <textarea name="description" required rows={3} defaultValue={v.description as string} className={inputClass} />
        </Field>
      </Section>

      <Section title="Документация и примеры">
        <Field label="Официальная документация (ссылка)" error={err.documentation_url}>
          <input name="documentation_url" type="url" placeholder="https://" defaultValue={v.documentation_url as string} className={inputClass} />
        </Field>

        <Field label="Документация (markdown)" error={err.documentation}>
          <textarea name="documentation" rows={4} defaultValue={v.documentation as string} className={inputClass} />
        </Field>

        <Field label="Как используется" error={err.usage}>
          <textarea name="usage" rows={3} defaultValue={v.usage as string} className={inputClass} />
        </Field>

        <Field label="Реальные примеры (необязательно; ссылки на примеры — сюда)" error={err.examples}>
          <textarea name="examples" rows={3} defaultValue={v.examples as string} className={inputClass} />
        </Field>

      </Section>

      <Section title="Для кого и о чём">
        {/* Роли — чекбоксы (урок: «чрез чекбокс или multiselect») */}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Рекомендуемые роли</legend>
          <div className="flex flex-wrap gap-4">
            {roles.map((role) => (
              <label key={role.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="role_ids" value={role.id} defaultChecked={checked("role_ids", role.id)} />
                {role.name}
              </label>
            ))}
          </div>
          {err.role_ids && <ErrorText>{err.role_ids}</ErrorText>}
        </fieldset>

        {/* Категории — выбрать из существующих или вписать новую */}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Категория</legend>
          {categories.length > 0 ? (
            <div className="flex flex-wrap gap-4">
              {categories.map((category) => (
                <label key={category.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="category_ids" value={category.id} defaultChecked={checked("category_ids", category.id)} />
                  {category.name}
                </label>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Категорий пока нет — впиши первую ниже.</p>
          )}
          <input name="new_category" placeholder="Новая категория" defaultValue={v.new_category as string} className={inputClass} />
          {err.new_category && <ErrorText>{err.new_category}</ErrorText>}
        </fieldset>

        <Field label="Теги (через запятую)" error={err.tags}>
          <input name="tags" placeholder="ide, бесплатный, llm" defaultValue={v.tags as string} className={inputClass} />
        </Field>

      </Section>

      <Section title="Скриншоты">
        <Field label="Скриншоты (jpg, png, webp; до 5 МБ каждый, до 10 штук)" error={err.images}>
          <input name="images" type="file" multiple accept="image/jpeg,image/png,image/webp" className="text-sm file:mr-3 file:rounded-lg file:border file:border-line-strong file:bg-accent file:px-3 file:py-1.5 file:text-accent-fg" />
        </Field>

      </Section>

      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
          {state.attempt > 0 && " Скриншоты выбери заново."}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-lg bg-primary px-6 py-2.5 font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
      >
        {pending ? "Сохраняем…" : "Сохранить"}
      </button>
    </form>
  );
}

// Подпись + поле + ошибка под ним
function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm">{label}</span>
      {children}
      {error && <ErrorText>{error}</ErrorText>}
    </label>
  );
}

function ErrorText({ children }: { children: React.ReactNode }) {
  return <span className="text-sm text-danger">{children}</span>;
}

// Блок формы: заголовок + поля в белой карточке
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-5 rounded-xl border border-line bg-surface p-4 sm:p-6">
      <legend className="px-1 text-sm font-semibold text-muted">{title}</legend>
      {children}
    </fieldset>
  );
}
