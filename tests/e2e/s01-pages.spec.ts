// S-01 구청·다른 자치구·가게 상세·기록 API·health
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { INITIAL } from "./s01-helpers";

/** 개발 DB 직접 조회 (playwright.config 와 같은 방식으로 호스트 포트로 바꾼다) — 저장 안 됨 확인용 */
function devDb() {
  const env = Object.fromEntries(readFileSync(".env", "utf-8").split("\n").map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/)).filter(Boolean).map((m) => [m![1], m![2]]));
  const url = (env.DATABASE_URL ?? "").replace("@db:5432", `@127.0.0.1:${env.DEV_DB_PORT ?? "5432"}`);
  return new PrismaClient({ datasources: { db: { url } } });
}

test.describe("기존 화면 @S-01", () => {
  test("REQ-H01 @S-01 /gu 는 200 으로 남현동 집계와 사당역 인파(실패 시 저장값·기준 시각)를 보인다", async ({ page }) => {
    const r = await page.goto("/gu", { timeout: 60_000 });
    expect(r!.status()).toBe(200);
    await expect(page.locator("h1")).toContainText("남현동");
    // 「확인 필요」 칸은 0이면 숨긴다 (T-89) — 3~4칸
    expect(await page.locator(".grid2").first().locator(".stat").count()).toBeGreaterThanOrEqual(3);
    for (const t of await page.locator(".grid2").first().locator(".stat").allTextContents()) expect(t).toMatch(/^\d+$/);
    await expect(page.getByText("지금 사당역 인파")).toBeVisible();
    await expect(page.getByText(/^관측 기준 .+ · 사당역 일대 지표/)).toBeVisible();
    await expect(page.getByText(/서울시 실시간 도시데이터 · .+/)).toBeVisible();
  });

  test("REQ-H02 @S-01 /gu/rules 는 200 으로 중구 조례 원문과 규칙 초안을 보인다", async ({ page }) => {
    const r = await page.goto("/gu/rules");
    expect(r!.status()).toBe(200);
    await expect(page.locator("h1")).toHaveText("조례 → 규칙 변환 시험 (AI)");
    await expect(page.getByRole("heading", { name: "① 조례 원문" })).toBeVisible();
    await expect(page.locator(".card").filter({ hasText: "① 조례 원문" }).locator("a").first()).toContainText("중구");
    expect(await page.locator(".card").filter({ hasText: "① 조례 원문" }).locator(".quote").count()).toBeGreaterThan(0);
    await expect(page.getByRole("heading", { name: "② AI 추출 초안" })).toBeVisible();
    expect(await page.locator(".card").filter({ hasText: "② AI 추출 초안" }).locator("tbody tr").count()).toBeGreaterThan(0);
  });

  test("REQ-H03 @S-01 /shop/{대표 가게} 는 200 으로 판정과 근거 조문을 보인다", async ({ page }) => {
    const r = await page.goto(`/shop/${INITIAL.id}`);
    expect(r!.status()).toBe(200);
    await expect(page.locator("h1")).toHaveText(INITIAL.n);
    await expect(page.getByTestId("owner-hero")).toContainText("가게 밖 영업이 안 돼요");
    await page.getByText("이 자리 정보 · 신고 순서 · 근거 조문 · 주변 가게").click();
    await expect(page.getByRole("heading", { name: "근거 조문" })).toBeVisible();
    const q = page.locator("h3:has-text('근거 조문') ~ .quote");
    expect(await q.count()).toBeGreaterThanOrEqual(2);
    expect((await q.first().textContent())!.trim().length).toBeGreaterThan(10);
  });

  test("REQ-H04 @S-01 없는 가게 id 로 /shop/{id} 를 열면 404", async ({ request }) => {
    expect((await request.get("/shop/0000000-000-0000-00000")).status()).toBe(404);
  });

  test("REQ-H05 @S-01 POST /api/checkin 의 kind 가 start·end 가 아니면 400 (저장 안 함)", async ({ request }) => {
    const db = devDb();
    const before = await db.checkin.count({ where: { shopId: INITIAL.id } });
    for (const kind of ["bogus", "", "START"]) {
      const r = await request.post("/api/checkin", { form: { shopId: INITIAL.id, kind }, maxRedirects: 0 });
      expect(r.status(), kind).toBe(400);
      expect(await r.json()).toEqual({ error: "bad request" });
    }
    expect(await db.checkin.count({ where: { shopId: INITIAL.id } })).toBe(before);
    await db.$disconnect();
  });

  test("REQ-I01 @S-01 GET /api/health 는 200 으로 {status:\"ok\"} 와 sha 를 돌려준다", async ({ request }) => {
    const r = await request.get("/api/health");
    expect(r.status()).toBe(200);
    const j = await r.json();
    expect(j.status).toBe("ok");
    expect(typeof j.sha).toBe("string");
    expect(j.sha.length).toBeGreaterThan(0);
  });
});
