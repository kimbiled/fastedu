import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // forbidden() в кабинетах школ — 403 для чужих ролей
    authInterrupts: true,
  },
  // Для деплоя в Docker в облаке в РК
  output: "standalone",
  // Поддомены школ в разработке: <slug>.localhost:3000
  allowedDevOrigins: ["*.localhost"],
};

export default nextConfig;
