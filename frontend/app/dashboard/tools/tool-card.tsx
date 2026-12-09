import Link from "next/link";
import { STATUS_LABELS, type Tool } from "@/lib/api";

// Карточка одного инструмента. Используется в списке, на Dashboard и в профиле
// footer — необязательный блок внизу карточки (в админке там кнопки «Одобрить» / «Отклонить»)
export function ToolCard({ tool, footer }: { tool: Tool; footer?: React.ReactNode }) {
  const preview = tool.images[0];

  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm transition hover:shadow-md">
      {preview ? (
        // Обычный <img>: картинка лежит на Laravel (localhost:8000), оптимизация Next.js тут не нужна
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={preview.url}
          alt={`Скриншот ${tool.name}`}
          className="aspect-video w-full border-b border-line object-cover object-top"
        />
      ) : (
        // Нет скриншота — первая буква названия на цветном фоне, чтобы карточки были одной высоты
        <div
          aria-hidden="true"
          className="flex aspect-video w-full items-center justify-center border-b border-line bg-accent text-4xl font-semibold text-accent-fg"
        >
          {tool.name.charAt(0).toUpperCase()}
        </div>
      )}

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-semibold">
            {/* Название ведёт на страницу инструмента: описание, оценка, комментарии */}
            <Link href={`/dashboard/tools/${tool.id}`} className="hover:text-primary hover:underline">
              {tool.name}
            </Link>
          </h3>
          {tool.categories.length > 0 && (
            <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-xs text-muted">
              {tool.categories.map((c) => c.name).join(", ")}
            </span>
          )}
        </div>

        {/* Статус показываем, только если инструмент ещё не в общем списке */}
        {tool.status !== "approved" && (
          <span
            className={`self-start rounded-full px-2 py-0.5 text-xs font-medium ${
              tool.status === "pending" ? "bg-accent text-accent-fg" : "border border-danger text-danger"
            }`}
          >
            {STATUS_LABELS[tool.status]}
          </span>
        )}
        {tool.status === "rejected" && tool.rejection_reason && <RejectionReason reason={tool.rejection_reason} />}

        {/* Рейтинг есть только у одобренных: «★ 4,3 (12) · 3 комм.» */}
        {tool.status === "approved" && tool.rating_count !== null && (
          <p className="text-sm text-muted">
            {tool.rating_count > 0 ? (
              <>
                <span className="font-medium text-foreground">★ {tool.rating_avg?.toLocaleString("ru-RU")}</span> (
                {tool.rating_count})
              </>
            ) : (
              "Без оценок"
            )}
            {tool.comments_count ? ` · комментариев: ${tool.comments_count}` : ""}
          </p>
        )}

        <p className="text-sm">{tool.description}</p>

        <dl className="flex flex-col gap-1 text-sm text-muted">
          {tool.roles.length > 0 && (
            <div>
              <dt className="inline">Для ролей: </dt>
              <dd className="inline">{tool.roles.map((r) => r.name).join(", ")}</dd>
            </div>
          )}
          <div>
            <dt className="inline">Добавил: </dt>
            <dd className="inline">{tool.author.name}</dd>
          </div>
        </dl>

        {tool.tags.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Теги">
            {tool.tags.map((tag) => (
              <li key={tag} className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-fg">
                #{tag}
              </li>
            ))}
          </ul>
        )}

        {/* mt-auto прижимает ссылку к низу карточки — у всех карточек ряда она на одной линии */}
        <a
          href={tool.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto self-start text-sm font-medium text-primary hover:underline"
        >
          Открыть сайт ↗<span className="sr-only"> {tool.name} (в новой вкладке)</span>
        </a>

        {footer && <div className="border-t border-line pt-3">{footer}</div>}
      </div>
    </li>
  );
}

// Причина отказа — видят автор и Owner; исправленный автором инструмент уходит на проверку, причина убирается
export function RejectionReason({ reason }: { reason: string }) {
  return (
    <p className="rounded-lg border border-danger/40 px-3 py-2 text-sm whitespace-pre-wrap break-words">
      <span className="font-medium text-danger">Причина отказа: </span>
      {reason}
    </p>
  );
}
