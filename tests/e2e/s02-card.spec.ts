// S-02 확인서 신규 — 서울 전체 보기(A08) · 상권 협약(D05) · 바깥 면적(D06·D07) · 데이터 출처 링크(G01)
import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { INITIAL, PARTNER, onScreen, openDetail, openMap, pickBySearch, waitIdle } from "./s01-helpers";

const panel = (page: Page) => page.locator("aside.bm-panel");
const allView = (page: Page) => page.getByRole("button", { name: "서울 전체 보기" });
const srcLink = (page: Page) => page.getByRole("link", { name: "데이터 출처" });
const areaInput = (page: Page) => page.getByLabel("바깥 자리 면적");
const areaOut = (page: Page) => page.locator(".bm-area-out");
const HINT = "0보다 크고 999 이하인 숫자(㎡)를 넣어 주세요";

/** seoul.geojson 의 경계 상자 [서, 남, 동, 북] */
function seoulBox() {
  const g = JSON.parse(readFileSync("public/boundary/seoul.geojson", "utf-8"));
  const xs: number[] = [], ys: number[] = [];
  const walk = (c: unknown): void => {
    if (typeof (c as number[])[0] === "number") { xs.push((c as number[])[0]); ys.push((c as number[])[1]); }
    else (c as unknown[]).forEach(walk);
  };
  for (const f of g.features) walk(f.geometry.coordinates);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** 서울 전체 보기 뒤: 확인서 닫힘 · 줌 13 미만 · 서울 경계 네 모서리가 화면 안 · 25개 구 조례 색 */
async function expectWholeSeoul(page: Page) {
  await expect(panel(page)).toHaveCount(0);
  await waitIdle(page);
  const zoom = await page.evaluate(() => (window as any).__bm.map.getZoom());
  expect(zoom).toBeLessThan(13);
  const [w, s, e, n] = seoulBox();
  for (const [lo, la] of [[w, s], [w, n], [e, s], [e, n]]) expect(await onScreen(page, lo, la), `${lo},${la}`).toBe(true);
  const codes = await page.evaluate(() => new Set((window as any).__bm.map.queryRenderedFeatures({ layers: ["gu-type"] }).map((f: any) => f.properties.code)).size);
  expect(codes).toBe(25);
}

/** 등록 면적(인허가 시설 총면적)이 비어 있는 가게 — 서울 열린데이터 원자료에서 FACILTOTSCP 빈 값 */
const NO_FA = { id: "3030000-101-2024-00366", n: "성수돈가스", q: "성수돈가스성동구성덕정길120,2층" };

test.describe("확인서 신규 @S-02", () => {
  test.beforeEach(async ({ page }) => { await openMap(page); });

  test("REQ-A08 @S-02 「서울 전체 보기」를 누르면 확인서를 닫고 서울 경계 전체가 화면에 들어온다 (줌 13 미만, 구별 조례 색)", async ({ page }) => {
    await expect(panel(page)).toBeVisible();
    await expect(allView(page)).toBeVisible();
    await allView(page).click();
    await expectWholeSeoul(page);
    // 비교 화면에서도 닫는다
    await page.locator(".bm-search input").fill("21C치킨");
    await page.locator(".bm-hits button").first().click();
    await expect(page.locator(".bm-name")).toHaveText(INITIAL.n, { timeout: 60_000 });
    await page.locator(".bm-act button", { hasText: "옆 가게와 비교" }).click();
    await expect(page.locator(".bm-cmp")).toContainText(PARTNER.n);
    await allView(page).click();
    await expectWholeSeoul(page);
  });

  test("REQ-G01 @S-02 지도 화면에 「데이터 출처」 링크가 범례가 접혀도 항상 보이고 /sources 를 연다", async ({ page }) => {
    const legend = page.locator("details.bm-legend");
    expect(await legend.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(false);
    await expect(srcLink(page)).toBeVisible();
    await expect(srcLink(page)).toHaveAttribute("href", "/sources");
    // 줌을 바꿔도(조례 색 화면) 보인다
    await allView(page).click();
    await waitIdle(page);
    await expect(srcLink(page)).toBeVisible();
    const [res] = await Promise.all([page.waitForResponse((r) => new URL(r.url()).pathname === "/sources" && r.request().isNavigationRequest()), srcLink(page).click()]);
    expect(res.status()).toBe(200);
    await expect(page).toHaveURL(/\/sources$/);
    await expect(page.getByRole("heading", { level: 1, name: "데이터 출처" })).toBeVisible();
  });

  test("REQ-D05 @S-02 확인할 항목에 ④상권 협약 줄(체크칸 포함)을 보인다", async ({ page }) => {
    await openDetail(page);
    const rows = page.locator(".bm-check > tbody > tr");
    await expect(rows).toHaveCount(4);
    const r4 = rows.nth(3);
    await expect(r4.locator("td.k")).toHaveText("④상권 협약");
    await expect(r4.locator("td").nth(1)).toContainText("상생협약");
    await expect(r4.locator("td").nth(1)).not.toContainText("구역 안");
    await expect(r4.locator('a[href^="tel:"]')).toHaveAttribute("href", "tel:028795740");
    const box = r4.locator("input[type=checkbox]");
    await box.check();
    await expect(r4).toHaveClass(/\bdone\b/);
    await box.uncheck();
    await expect(r4).not.toHaveClass(/\bdone\b/);
  });

  test("REQ-D06 @S-02 ②줄 바깥 자리 면적에 숫자를 넣으면 등록 면적과의 합계(참고)를 보이고, 등록 면적이 없으면 그 사실을 보인다", async ({ page }) => {
    await openDetail(page);
    const r2 = page.locator(".bm-check > tbody > tr").nth(1);
    const inp = r2.getByLabel("바깥 자리 면적");
    await expect(inp).toHaveAttribute("inputmode", "decimal");
    const fa = await page.evaluate((id) => {
      const m = (window as any).__bm.map;
      return m.querySourceFeatures("base", { sourceLayer: "shops", filter: ["==", ["get", "id"], id] })[0]?.properties.fa as string;
    }, INITIAL.id);
    expect(Number(fa)).toBeGreaterThan(0);
    await inp.fill("12");
    const z = Math.round((Number(fa) + 12) * 100) / 100;
    await expect(r2.locator(".bm-area-out")).toHaveText(`인허가 등록 면적 ${Number(fa)}㎡ + 바깥 자리 12㎡ = 합계 ${z}㎡ (참고)`);
    await inp.fill("7.5");
    await expect(areaOut(page)).toHaveText(`인허가 등록 면적 ${Number(fa)}㎡ + 바깥 자리 7.5㎡ = 합계 ${Math.round((Number(fa) + 7.5) * 100) / 100}㎡ (참고)`);
    // 등록 면적이 없는 가게 — 가게가 바뀌면 입력도 비워진다
    await pickBySearch(page, NO_FA.q, NO_FA.n);
    const fa2 = await page.evaluate((id) => {
      const m = (window as any).__bm.map;
      return m.querySourceFeatures("base", { sourceLayer: "shops", filter: ["==", ["get", "id"], id] })[0]?.properties.fa ?? null;
    }, NO_FA.id);
    expect(Number(fa2) > 0, `테스트 전제(데이터) 깨짐 — ${NO_FA.n}(${NO_FA.id}) 에 등록 면적 ${fa2}㎡ 가 생김. 기능 결함이 아니라 데이터 갱신 탓: 원자료 FACILTOTSCP 가 빈 다른 가게로 NO_FA 를 바꿀 것`).toBe(false);
    await expect(areaInput(page)).toHaveValue("");
    await areaInput(page).fill("12");
    await expect(areaOut(page)).toHaveText("바깥 자리 12㎡ (등록 면적 정보 없음)");
  });

  test("REQ-D07 @S-02 비었거나 숫자가 아니거나 범위 밖이면 합계 없이 안내를 보이고, 입력값을 서버로 보내거나 저장하지 않는다", async ({ page }) => {
    await openDetail(page);
    const sent: string[] = [];
    page.on("request", (r) => sent.push(r.url() + " " + (r.postData() ?? "")));
    await expect(areaInput(page)).toHaveValue("");
    await expect(areaOut(page)).toHaveText(HINT);
    for (const raw of ["abc", "0", "-3", "1000", "999.1", "12.34"]) {
      await areaInput(page).fill(raw);
      await expect(areaOut(page), raw).toHaveText(HINT);
      await expect(areaOut(page), raw).not.toContainText("합계");
    }
    await areaInput(page).fill("321.7");
    await expect(areaOut(page)).toContainText("합계");
    await areaInput(page).fill("");
    await expect(areaOut(page)).toHaveText(HINT);
    await page.waitForTimeout(500);
    expect(sent.filter((x) => x.includes("321.7") || x.includes("321%2E7"))).toEqual([]);
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
    expect(stored).not.toContain("321.7");
  });
});

test.describe("휴대폰 @S-02", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test.beforeEach(async ({ page }) => { await openMap(page); });

  test("REQ-A08 @S-02 휴대폰에서도 「서울 전체 보기」가 보이고 누르면 서울 경계 전체가 들어온다", async ({ page }) => {
    await expect(allView(page)).toBeInViewport();
    await allView(page).click();
    await expectWholeSeoul(page);
  });

  test("REQ-G01 @S-02 휴대폰에서 확인서가 열려 범례가 숨어도 「데이터 출처」 링크가 보인다", async ({ page }) => {
    await expect(panel(page)).toBeVisible();
    await expect(page.locator("details.bm-legend")).toBeHidden();
    await expect(srcLink(page)).toBeInViewport();
    await expect(srcLink(page)).toHaveAttribute("href", "/sources");
  });
});
