# Next.js для разработки в контейнере.
# Зависимости ставятся внутри образа (под Linux) — нативные модули с Mac здесь не работают.
# Код подключается томом из ./frontend, поэтому правки видны без пересборки.
FROM node:22.18-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

ENV NEXT_TELEMETRY_DISABLED=1

# --webpack + WATCHPACK_POLLING (в docker-compose.yml): на Mac файловые события из папки компьютера
# не доходят в контейнер, поэтому webpack сам опрашивает файлы. -H 0.0.0.0 — слушать внутри контейнера;
# наружу порт открыт только на 127.0.0.1 (docker-compose.yml)
CMD ["npx", "next", "dev", "--webpack", "-H", "0.0.0.0", "-p", "3000"]
