import { useSyncExternalStore } from "react";

// true — страница «ожила» в браузере (React подключил обработчики), false — на сервере и до этого.
// Кнопки с подтверждением (confirm) до этого неактивны: иначе ранний клик отправил бы форму без вопроса
const subscribe = () => () => {};

export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
