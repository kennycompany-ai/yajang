// S-03 데이터 출처 페이지 /sources
import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { SOURCES, shopCounts, statusCounts, num, type ShopStats } from "../../src/lib/sources";

const stats = JSON.parse(readFileSync("public/boundary/seoul-shops-stats.json", "utf-8")) as ShopStats;
const shots = !!process.env.SCREENS; // SCREENS=1 일 때만 docs/screens 에 저장

async function open(page: Page) {
  const r = await page.goto("/sources");
  expect(r!.status()).toBe(200);
}

test.describe("데이터 출처 @S-03", () => {
  test("REQ-G02 @S-03 출처 표 — 데이터마다 이름·제공 기관·받는 방식·기준일·쓰는 곳, 서울 열린데이터 표시", async ({ page }) => {
    await open(page);
    await expect(page).toHaveTitle("데이터 출처 — 야장 길잡이");
    const table = page.getByRole("table", { name: "데이터 출처" });
    for (const h of ["데이터", "제공 기관", "받는 방식", "기준일·수집일", "쓰는 곳"]) await expect(table.getByRole("columnheader", { name: h })).toBeVisible();
    const rows = table.locator("tbody tr");
    await expect(rows).toHaveCount(SOURCES.length);
    for (const [i, s] of SOURCES.entries()) {
      const row = rows.nth(i);
      await expect(row).toContainText(s.name);
      await expect(row).toContainText(s.org);
      await expect(row).toContainText(s.usedFor);
      for (const k of [2, 3]) {
        const t = (await row.locator("td").nth(k).innerText()).trim();
        expect(t, `${s.id} 칸 ${k}`).not.toBe("");
        expect(t, `${s.id} 칸 ${k}`).not.toBe("—");
      }
      await expect(row.locator("td").nth(2)).toHaveText(s.method);
      await expect(row.locator("td").nth(3)).toHaveText(s.at);
      await expect(row.getByText("서울 열린데이터", { exact: true })).toHaveCount(s.seoulOpenData ? 1 : 0);
    }
    await expect(page.getByRole("link", { name: "지도로 돌아가기" })).toHaveAttribute("href", "/");
    if (shots) await page.screenshot({ path: "docs/screens/S-03-desktop.png", fullPage: true });
  });

  test("REQ-G03 @S-03 영업 중 가게 수·지도에 연결한 수·연결 못 한 수와 사유별 수", async ({ page }) => {
    await open(page);
    const c = shopCounts(stats);
    const box = page.getByRole("region", { name: "가게 수" });
    await expect(box.getByTestId("shops-total")).toHaveText(num(c.total));
    await expect(box.getByTestId("shops-mapped")).toHaveText(num(stats.mapped));
    await expect(box.getByTestId("shops-missing")).toHaveText(num(c.missing));
    for (const [why, n] of c.reasons) await expect(box.getByTestId(`missing-${why}`)).toHaveText(num(n));
  });

  test("REQ-G04 @S-03 판정 상태별 가게 수와 판정 데이터 생성 시각", async ({ page }) => {
    await open(page);
    const box = page.getByRole("region", { name: "판정 상태별 가게 수" });
    const rows = statusCounts(stats);
    await expect(box.locator("tbody tr")).toHaveCount(rows.length);
    for (const [i, r] of rows.entries()) {
      await expect(box.locator("tbody tr").nth(i)).toContainText(r.label);
      await expect(box.locator("tbody tr").nth(i).locator("td").last()).toHaveText(num(r.n));
    }
    await expect(box).toContainText(`판정 데이터 생성 ${stats.fetched_at}`);
  });

  test("REQ-G05 @S-03 사례 검증 — 남현동 190곳 중 169곳 두 출처 일치·불일치 0·건축물대장 없음 21, 「전체 정확도」 없음", async ({ page }) => {
    await open(page);
    const box = page.getByRole("region", { name: "사례 검증" });
    await expect(box).toContainText("관악구 남현동 190곳 중 169곳");
    await expect(box).toContainText("불일치 0곳");
    await expect(box).toContainText("건축물대장 없음 21곳");
    expect(await page.locator("body").innerText()).not.toContain("전체 정확도");
  });
});

test.describe("데이터 출처 휴대폰 @S-03", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("REQ-G02 @S-03 휴대폰 390px: 가로 스크롤 없이 출처 표가 세로로 쌓인다", async ({ page }) => {
    await open(page);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(sw).toBeLessThanOrEqual(390);
    const first = page.getByRole("table", { name: "데이터 출처" }).locator("tbody tr").first();
    await expect(first).toContainText(SOURCES[0].name);
    if (shots) await page.screenshot({ path: "docs/screens/S-03-mobile.png", fullPage: true });
  });
});
