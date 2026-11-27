// Общее для форм и фильтров кабинета — правится в одном месте.

// Поле ввода: на телефоне шрифт 16px (iPhone не приближает страницу), с sm — 14px
export const inputClass = "w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-base sm:text-sm";

// Параметр из адреса страницы (?name=…) может прийти списком — берём первое значение
export function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}
