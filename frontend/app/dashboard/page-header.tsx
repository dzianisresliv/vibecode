import Link from "next/link";

// Шапка страницы внутри кабинета: заголовок, подзаголовок и (необязательно) главная кнопка справа.
// Одна на все страницы — чтобы заголовки везде стояли одинаково.
export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {action && (
        <div className="self-start sm:self-auto">
          <PrimaryLink href={action.href}>{action.label}</PrimaryLink>
        </div>
      )}
    </div>
  );
}

// Ссылка, оформленная как главная кнопка (индиго)
export function PrimaryLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-block rounded-lg bg-primary px-4 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover"
    >
      {children}
    </Link>
  );
}
