import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteComment, rateTool } from "@/app/actions/feedback";
import { Markdown } from "@/app/components/markdown";
import { Toast } from "@/app/components/toast";
import { getComments, getTool, STATUS_LABELS, type Tool } from "@/lib/api";
import { getCurrentUser, type User } from "@/lib/auth";
import { first } from "../../form-utils";
import { CommentForm } from "./comment-form";
import { DeleteToolButton } from "./delete-tool-button";
import { RejectionReason } from "../tool-card";

// Страница инструмента: http://localhost:3000/dashboard/tools/5
// Всё об инструменте + рейтинг 1–5 и комментарии (бонус Дня 10)

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

// Сообщения после действий: ?feedback=rated → «Оценка сохранена»
const FEEDBACK: Record<string, { message: string; variant: "success" | "warning" }> = {
  rated: { message: "Оценка сохранена.", variant: "success" },
  commented: { message: "Комментарий добавлен.", variant: "success" },
  deleted: { message: "Комментарий удалён.", variant: "success" },
  updated: { message: "Изменения сохранены.", variant: "success" },
  error: { message: "Не получилось. Обнови страницу и попробуй ещё раз.", variant: "warning" },
};

export default function ToolPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <Link href="/dashboard/tools" className="self-start text-sm text-primary hover:underline">
        ← Все инструменты
      </Link>
      {/* Адрес и данные читаем внутри Suspense — так требует Next.js 16 с cacheComponents */}
      <Suspense fallback={<p className="text-muted">Загрузка…</p>}>
        <ToolDetails params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ToolDetails({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const user = await getCurrentUser(); // не вошёл → на /login
  const { id } = await params;
  const feedback = FEEDBACK[first((await searchParams).feedback)];

  // Номер — только цифры: «5abc» или «..» в адрес запроса к API не попадут
  if (!/^\d+$/.test(id)) notFound();
  const tool = await getTool(id);
  if (!tool) notFound(); // нет такого или неодобренный чужой — Laravel ответил 404

  const approved = tool.status === "approved";
  // Кнопки «Изменить» и «Удалить» — только тем, кому Laravel разрешит: автор и Owner
  const canEdit = tool.author.id === user.id || user.role === "owner";
  const imagesFailed = first((await searchParams).images) === "failed";
  const comments = approved ? await getComments(tool.id) : [];

  return (
    <>
      {feedback && <Toast message={feedback.message} variant={feedback.variant} clearParams={["feedback"]} />}
      {imagesFailed && (
        <Toast message="Инструмент сохранён, но скриншоты изменить не получилось." variant="warning" clearParams={["images"]} />
      )}

      <article className="flex flex-col gap-6 rounded-xl border border-line bg-surface p-4 sm:p-6">
        <header className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold">{tool.name}</h1>
            {!approved && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-fg">
                {STATUS_LABELS[tool.status]}
              </span>
            )}
          </div>
          {tool.status === "rejected" && tool.rejection_reason && (
            <div className="flex flex-col gap-1">
              <RejectionReason reason={tool.rejection_reason} />
              {canEdit && <p className="text-sm text-muted">Исправь инструмент — после сохранения он снова уйдёт на проверку.</p>}
            </div>
          )}
          <RatingSummary tool={tool} />
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/dashboard/tools/${tool.id}/edit`}
                className="rounded-lg border border-line-strong px-4 py-2 text-sm font-medium hover:bg-accent"
              >
                Изменить
              </Link>
              <DeleteToolButton toolId={tool.id} toolName={tool.name} />
            </div>
          )}
          <p className="text-sm text-muted">
            Добавил: {tool.author.name}
            {tool.categories.length > 0 && <> · {tool.categories.map((c) => c.name).join(", ")}</>}
            {tool.roles.length > 0 && <> · для ролей: {tool.roles.map((r) => r.name).join(", ")}</>}
          </p>
        </header>

        {tool.images.length > 0 && (
          <ul className="grid gap-3 sm:grid-cols-2" aria-label="Скриншоты">
            {tool.images.map((image, i) => (
              <li key={image.id}>
                {/* Картинка лежит на Laravel (localhost:8000), оптимизация Next.js не нужна */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt={`Скриншот ${i + 1}: ${tool.name}`}
                  className="w-full rounded-lg border border-line"
                />
              </li>
            ))}
          </ul>
        )}

        {/* Тексты — как обычный текст: HTML внутри не выполнится (React экранирует) */}
        <TextBlock title="Описание" text={tool.description} />
        <TextBlock title="Как используется" text={tool.usage} />
        <TextBlock title="Реальные примеры" text={tool.examples} />
        {tool.documentation && (
          <section className="flex flex-col gap-1">
            <h2 className="text-sm font-semibold text-muted">Документация</h2>
            <Markdown text={tool.documentation} />
          </section>
        )}

        <div className="flex flex-wrap gap-4 text-sm">
          <ExternalLink href={tool.url} label="Открыть сайт" />
          {tool.documentation_url && <ExternalLink href={tool.documentation_url} label="Официальная документация" />}
        </div>

        {tool.tags.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Теги">
            {tool.tags.map((tag) => (
              <li key={tag} className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-fg">
                #{tag}
              </li>
            ))}
          </ul>
        )}
      </article>

      {approved ? (
        <>
          <RatingSection tool={tool} user={user} />
          <CommentsSection toolId={tool.id} comments={comments} user={user} />
        </>
      ) : (
        <p className="text-sm text-muted">Оценки и комментарии появятся, когда инструмент одобрят.</p>
      )}
    </>
  );
}

// «★ 4,3 · 12 оценок · 3 комментария»
function RatingSummary({ tool }: { tool: Tool }) {
  if (!tool.rating_count) return <p className="text-sm text-muted">Оценок пока нет</p>;
  return (
    <p className="text-sm">
      <span className="font-semibold">★ {tool.rating_avg?.toLocaleString("ru-RU")}</span>
      <span className="text-muted"> · оценок: {tool.rating_count}</span>
    </p>
  );
}

function RatingSection({ tool, user }: { tool: Tool; user: User }) {
  const own = tool.author.id === user.id;
  return (
    <section aria-labelledby="rating-title" className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 sm:p-6">
      <h2 id="rating-title" className="text-lg font-semibold">Оценка</h2>
      {own ? (
        <p className="text-sm text-muted">Свой инструмент оценить нельзя.</p>
      ) : (
        <form action={rateTool} className="flex flex-col gap-2">
          <input type="hidden" name="tool_id" value={tool.id} />
          <p className="text-sm text-muted">
            {tool.my_rating ? `Твоя оценка: ${tool.my_rating} из 5. Можно изменить.` : "Нажми на звезду, чтобы оценить."}
          </p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="submit"
                name="stars"
                value={n}
                aria-label={`Оценить на ${n} из 5`}
                aria-pressed={tool.my_rating === n}
                className={`rounded-lg px-2 py-1 text-2xl leading-none hover:bg-accent ${
                  tool.my_rating && n <= tool.my_rating ? "text-primary" : "text-muted"
                }`}
              >
                {tool.my_rating && n <= tool.my_rating ? "★" : "☆"}
              </button>
            ))}
          </div>
        </form>
      )}
    </section>
  );
}

function CommentsSection({ toolId, comments, user }: { toolId: number; comments: Awaited<ReturnType<typeof getComments>>; user: User }) {
  return (
    <section aria-labelledby="comments-title" className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 sm:p-6">
      <h2 id="comments-title" className="text-lg font-semibold">Комментарии ({comments.length})</h2>
      <CommentForm toolId={toolId} />

      {comments.length === 0 ? (
        <p className="text-sm text-muted">Комментариев пока нет — будь первым.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {comments.map((comment) => (
            <li key={comment.id} className="flex flex-col gap-1 border-t border-line pt-3">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>
                  <span className="font-medium">{comment.author.name}</span>
                  <span className="text-muted"> · {comment.created_at.slice(0, 16)}</span>
                </span>
                {/* Кнопка — только тем, кому Laravel разрешит удалить: автор комментария и Owner */}
                {(comment.author.id === user.id || user.role === "owner") && (
                  <form action={deleteComment}>
                    <input type="hidden" name="tool_id" value={toolId} />
                    <input type="hidden" name="comment_id" value={comment.id} />
                    <button type="submit" className="text-danger hover:underline">
                      Удалить
                    </button>
                  </form>
                )}
              </div>
              <p className="whitespace-pre-wrap break-words text-sm">{comment.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function TextBlock({ title, text }: { title: string; text: string | null }) {
  if (!text) return null;
  return (
    <section className="flex flex-col gap-1">
      <h2 className="text-sm font-semibold text-muted">{title}</h2>
      <p className="whitespace-pre-wrap break-words text-sm">{text}</p>
    </section>
  );
}

// Внешняя ссылка: новая вкладка, без доступа чужой страницы к нашей (noopener noreferrer)
function ExternalLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-primary hover:underline">
      {label} ↗<span className="sr-only"> (в новой вкладке)</span>
    </a>
  );
}
