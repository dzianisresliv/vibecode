# Правила для AI-агентов (backend, Laravel)

- PHP и Composer работают только в Docker. Не устанавливать PHP на компьютер и не запускать
  скачанные из интернета скрипты (`curl ... | bash`, `iex (...DownloadString...)`).
- Команды Laravel и Composer — через контейнер: `docker compose exec backend php artisan <команда>`,
  `docker compose exec backend composer <команда>`.
- Новую зависимость добавлять только с объяснением, зачем она нужна; после — `composer audit`.
- Не читать и не выводить содержимое `.env`; не добавлять пароли, ключи и токены в код и коммиты.
- Любой новый адрес API — под `auth:sanctum`; действия только для Owner — под `role:owner`;
  менять чужие данные — только после проверки прав (см. `Tool::canBeEditedBy`).
- Общие правила и безопасность — `../AGENTS.md`; как устроен проект — `../README.md`.
