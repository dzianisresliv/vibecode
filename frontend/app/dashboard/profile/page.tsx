import { Suspense } from "react";
import { getTools } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { Toast } from "@/app/components/toast";
import { PageHeader, PrimaryLink } from "../page-header";
import { ToolCard } from "../tools/tool-card";
import { TwoFactorPanel } from "./two-factor-panel";
import { AccountForms } from "./account-forms";
import { first } from "../form-utils";
import { pageParam, Pagination } from "../pagination";

// Страница «Профиль»: http://localhost:3000/dashboard/profile
// Кто я (имя, почта, роль), двухфакторная защита и какие инструменты я добавил
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function ProfilePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <PageHeader title="Профиль" />
      <Suspense fallback={<p className="text-muted">Загрузка профиля…</p>}>
        <Profile searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Profile({ searchParams }: { searchParams: SearchParams }) {
  const user = await getCurrentUser();
  const params = await searchParams;
  // Свои инструменты в любом статусе: на проверке, одобренные, отклонённые
  const minePage = await getTools({ mine: "1", page: pageParam(first(params.page)) });
  const mine = minePage.tools;
  // Сюда ведёт форма «Добавить инструмент» с ?created=id (&images=failed)
  const created = typeof params.created === "string" ? params.created : "";
  const imagesFailed = params.images === "failed";
  // После смены имени или пароля форма ведёт сюда с ?done=name / ?done=password
  const done = first(params.done);
  const doneMessage = done === "name" ? "Имя сохранено." : done === "password" ? "Пароль изменён. Другие входы закрыты." : "";

  return (
    <>
      {created && (
        <Toast
          key={created}
          variant={imagesFailed ? "warning" : "success"}
          message={
            imagesFailed
              ? "Инструмент отправлен на проверку, но скриншоты не загрузились."
              : "Инструмент отправлен на проверку. В общем списке он появится после одобрения Owner."
          }
        />
      )}

      <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6 sm:flex-row sm:items-center">
        {/* Кружок с первой буквой имени — вместо фото */}
        <div
          aria-hidden="true"
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-accent text-2xl font-semibold text-accent-fg"
        >
          {user.name.charAt(0).toUpperCase()}
        </div>
        <dl className="grid flex-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-muted">Имя</dt>
            <dd className="font-medium">{user.name}</dd>
          </div>
          <div>
            <dt className="text-muted">Почта</dt>
            <dd className="font-medium break-all">{user.email}</dd>
          </div>
          <div>
            <dt className="text-muted">Роль</dt>
            <dd>
              <span className="rounded-full bg-accent px-2 py-0.5 font-medium text-accent-fg">{user.role_label}</span>
            </dd>
          </div>
        </dl>
      </section>

      {doneMessage && <Toast key={done} message={doneMessage} clearParams={["done"]} />}

      <AccountForms name={user.name} />

      <TwoFactorPanel enabled={user.two_factor_enabled} recoveryCodesLeft={user.recovery_codes_left} />

      <section className="flex flex-col gap-4" aria-labelledby="my-tools-title">
        <h2 id="my-tools-title" className="text-lg font-semibold">
          Мои инструменты <span className="text-muted">({minePage.total})</span>
        </h2>
        {minePage.total === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-strong p-8 text-center text-muted">
            Ты ещё не добавил ни одного инструмента.
            <PrimaryLink href="/dashboard/tools/new">+ Добавить инструмент</PrimaryLink>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {mine.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </ul>
        )}
        <Pagination page={minePage.page} lastPage={minePage.lastPage} params={{}} path="/dashboard/profile" />
      </section>
    </>
  );
}
