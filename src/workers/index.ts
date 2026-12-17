/**
 * Worker entrypoint — 웹 서버와 별도 프로세스로 실행되는 백그라운드 작업.
 *
 *   dev  : npx tsx --watch src/workers/index.ts   (docker-compose.yml)
 *   prod : node dist/workers/index.mjs            (esbuild 번들, Dockerfile.prod)
 *
 * 기동 여부는 .env 의 COMPOSE_PROFILES 에 worker 가 있는지로 결정된다.
 *
 * 이 파일은 동작하는 스텁이다 — DB 연결과 종료 처리를 실제로 수행하므로
 * worker 프로파일을 켜면 그대로 살아 있는다. 작업은 아래 tick() 을 대체할 것.
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const INTERVAL_MS = Number(process.env.WORKER_INTERVAL_MS ?? 60_000);

let timer: NodeJS.Timeout | undefined;
let running = false;
let shuttingDown = false;

function log(msg: string) {
  console.log(`[worker] ${new Date().toISOString()} ${msg}`);
}

/** 주기 작업 — 실제 작업으로 교체할 지점 */
async function tick() {
  // 겹침 방지: 이전 tick 이 아직 돌고 있으면 이번 회차는 건너뛴다.
  if (running || shuttingDown) return;
  running = true;
  try {
    await prisma.$queryRaw`SELECT 1`;
    log("heartbeat ok");
  } catch (err) {
    // 죽지 않는다 — DB 재기동 중일 수 있고, 다음 회차에 다시 시도한다.
    log(`heartbeat failed: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    running = false;
  }
}

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  log(`${signal} — shutting down`);
  if (timer) clearInterval(timer);

  // 진행 중인 tick 이 끝날 때까지 최대 10초 기다린다 (작업 중 끊김 방지)
  const deadline = Date.now() + 10_000;
  while (running && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 100));
  }
  if (running) log("작업이 10초 내에 끝나지 않아 강제 종료합니다");

  await prisma.$disconnect().catch(() => {});
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

// 예기치 못한 오류로 프로세스가 조용히 죽는 것을 막는다 (restart 루프 방지)
process.on("unhandledRejection", (reason) => {
  log(`unhandledRejection: ${reason instanceof Error ? reason.message : String(reason)}`);
});

async function main() {
  log(`starting (interval=${INTERVAL_MS}ms, TZ=${process.env.TZ ?? "unset"})`);
  await tick();
  timer = setInterval(() => void tick(), INTERVAL_MS);
}

void main();
