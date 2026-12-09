import Link from "next/link";

// Переключатель страниц под списком: «← Назад · Страница 2 из 5 · Вперёд →».
// Ссылки сохраняют фильтры из адреса и меняют только page — такую страницу можно отправить коллеге.

type Params = Record<string, string>;

export function Pagination({ page, lastPage, params, path }: { page: number; lastPage: number; params: Params; path: string }) {
  if (lastPage <= 1) return null;

  const href = (target: number) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
    if (target > 1) query.set("page", String(target));
    else query.delete("page");
    const qs = query.toString();
    return qs ? `${path}?${qs}` : path;
  };
  const linkClass = "rounded-lg border border-line-strong px-3 py-1.5 hover:bg-accent";

  return (
    <nav aria-label="Страницы списка" className="flex items-center justify-center gap-3 text-sm">
      {page > 1 ? (
        <Link href={href(page - 1)} className={linkClass} rel="prev">← Назад</Link>
      ) : (
        <span className="px-3 py-1.5 text-muted" aria-hidden="true">← Назад</span>
      )}
      <span aria-current="page">Страница {page} из {lastPage}</span>
      {page < lastPage ? (
        <Link href={href(page + 1)} className={linkClass} rel="next">Вперёд →</Link>
      ) : (
        <span className="px-3 py-1.5 text-muted" aria-hidden="true">Вперёд →</span>
      )}
    </nav>
  );
}

// Номер страницы из адреса: только целое ≥ 1, иначе первая
export function pageParam(value: string): string {
  return /^[1-9]\d{0,5}$/.test(value) ? value : "";
}
