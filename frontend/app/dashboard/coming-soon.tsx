// Заглушка для страниц, которые сделаем в следующие дни курса
export function ComingSoon({ title }: { title: string }) {
  return (
    <main id="content" tabIndex={-1} className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted">Скоро. Эту страницу сделаем в следующие дни курса.</p>
    </main>
  );
}
