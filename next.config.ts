import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Значок разработчика перекрывает нижнюю панель отчёта в демо-режиме
  devIndicators: false,
  // Не создавать служебные файлы в проекте при запуске next dev
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // Логотип отправляется серверным действием (до 3 МБ плюс служебные данные формы).
    // Фото неисправностей идут отдельным обработчиком /api/uploads со своим лимитом.
    serverActions: { bodySizeLimit: "4mb" },
  },
  // Демо-режим открывают с телефона по IP компьютера — разрешаем такие адреса только в разработке.
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*", "10.*.*.*", "172.*.*.*"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/r/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};

export default nextConfig;
