import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // forbidden() в кабинетах школ — 403 для чужих ролей
    authInterrupts: true,
  },
  // Для деплоя в Docker в облаке в РК. На Vercel standalone ломает сборку
  // (ENOENT .next/next-server.js.nft.json) — там у Vercel свой сборщик.
  output: process.env.VERCEL ? undefined : "standalone",
  // Поддомены школ в разработке: <slug>.localhost:3000
  allowedDevOrigins: ["*.localhost"],
};

export default nextConfig;
