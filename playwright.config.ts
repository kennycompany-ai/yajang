import { randomBytes } from "node:crypto";
// e2e — verify.sh 가 E2E_PORT 를 경로 해시로 배정한다. 서버는 이 작업 폴더에서 next dev 로 띄운다.
// .next-e2e 를 따로 써서 개발 컨테이너(.next)와 겹치지 않게 한다. DB 는 개발 DB 를 호스트 포트로 본다.
import { defineConfig, devices } from "@playwright/test";
import { readFileSync } from "node:fs";

const port = Number(process.env.E2E_PORT ?? 4600);
const env: Record<string, string> = {};
try {
  for (const line of readFileSync(".env", "utf-8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2];
  }
} catch { /* .env 없으면 기본값 */ }
const dbUrl = (env.DATABASE_URL ?? "").replace("@db:5432", `@127.0.0.1:${env.DEV_DB_PORT ?? "5432"}`);

// e2e 관리자 비밀번호 — 실행마다 새로 만든다(테스트 작업자도 같은 값을 env 로 받는다)
const adminPw = (process.env.E2E_ADMIN_PW ??= randomBytes(12).toString("hex"));

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 30_000 },
  workers: 2,
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: `npx next dev -p ${port}`,
    url: `http://127.0.0.1:${port}/api/health`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: { ...env, DATABASE_URL: dbUrl, NEXT_DIST_DIR: ".next-e2e", SETTINGS_FILE: ".next-e2e/e2e-settings.json", NODE_ENV: "development", ADMIN_PASSWORD: adminPw },
  },
});
