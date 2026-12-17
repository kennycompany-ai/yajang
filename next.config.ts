import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // e2e 서버는 .next-e2e 를 써서 개발 컨테이너의 .next 와 겹치지 않게 한다 (playwright.config.ts)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["@prisma/client"],
};

export default nextConfig;
