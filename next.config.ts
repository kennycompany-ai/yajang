import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // e2e 서버는 .next-e2e 를 써서 개발 컨테이너의 .next 와 겹치지 않게 한다 (playwright.config.ts)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["@prisma/client"],
  // 개발 표시(N 원)가 하단 고정 버튼과 겹쳐 캡처·시연에 나와서 끈다
  devIndicators: false,
};

export default nextConfig;
