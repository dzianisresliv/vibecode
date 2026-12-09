import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Режим разработки отдаёт свои скрипты только адресу localhost. 127.0.0.1 — тот же компьютер
  // (порт 3000 открыт только на нём, docker-compose.yml), без этой строки страница по нему не оживает
  allowedDevOrigins: ["127.0.0.1"],
  partialPrefetching: true,
  // Форма инструмента отправляет скриншоты: до 10 файлов по 5 МБ (по умолчанию Next.js пускает только 1 МБ)
  experimental: {
    serverActions: {
      bodySizeLimit: "55mb",
    },
  },
  // Защитные заголовки для всех страниц: сайт нельзя встроить в чужую страницу (защита от
  // кликджекинга), браузер не угадывает тип файла, чужим сайтам не уходит полный адрес страницы
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
