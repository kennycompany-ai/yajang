// S-01 가게 검색
import { test, expect } from "@playwright/test";
import { SEOUL_STATUS, type SeoulStatus } from "@/lib/seoul";
import { onScreen, openMap, pickBySearch, shopOf } from "./s01-helpers";

const norm = (s: string) => s.replace(/\s+/g, "").toLowerCase();

test.describe("검색 @S-01", () => {
  test("REQ-B01 @S-01 검색칸에 글자를 넣으면 이름·주소에 그 글자가 든 가게를 최대 20곳, 판정 색 점·이름·주소로 보인다", async ({ page }) => {
    await openMap(page);
    await page.locator(".bm-search input").fill("치킨");
    const hits = page.locator(".bm-hits button");
    await expect(hits.first()).toBeVisible();
    expect(await hits.count()).toBe(20); // 「치킨」은 20곳을 넘는다 → 최대 20
    const res = await (await page.request.get(`/api/search?q=${encodeURIComponent("치킨")}`)).json() as { n: string; st: SeoulStatus }[];
    expect(res).toHaveLength(20);
    await expect(hits.locator("b")).toHaveText(res.map((x) => x.n));
    const hex = (c: string) => `rgb(${[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(", ")})`;
    const dots = await hits.locator("i").evaluateAll((es) => es.map((e) => getComputedStyle(e).backgroundColor));
    expect(dots).toEqual(res.map((x) => hex(SEOUL_STATUS[x.st].color)));
    expect(new Set(res.map((x) => x.st)).size).toBeGreaterThanOrEqual(1);
    for (const h of await hits.all()) {
      const n = await h.locator("b").textContent();
      const a = await h.locator("span").textContent();
      expect(n && a).toBeTruthy();
      expect(norm(n! + a!)).toContain("치킨");
      expect(await h.locator("i").evaluate((e) => getComputedStyle(e).backgroundColor)).toMatch(/^rgb\(/);
    }
    // 주소로도 찾는다 + 적게 맞으면 그만큼만
    const s = shopOf("plan");
    await page.locator(".bm-search input").fill(s.a);
    await expect(hits.filter({ hasText: s.n }).first()).toBeVisible();
    const api = await (await page.request.get(`/api/search?q=${encodeURIComponent(s.a)}`)).json();
    expect(api.length).toBeLessThanOrEqual(20);
    await expect(hits).toHaveCount(api.length);
  });

  test("REQ-B02 @S-01 검색 결과를 고르면 그 가게로 지도를 옮기고 확인서를 연다", async ({ page }) => {
    await openMap(page);
    const s = shopOf("plan"); // 성동구 — 첫 화면(관악구)에서 멀리
    expect(await onScreen(page, s.lon, s.lat)).toBe(false);
    await pickBySearch(page, s.q, s.n);
    await expect(page.locator(".bm-hits")).toHaveCount(0);
    expect(await onScreen(page, s.lon, s.lat)).toBe(true);
    expect(await page.evaluate(() => (window as any).__bm.map.getZoom())).toBeGreaterThanOrEqual(17.5);
  });

  test("REQ-B03 @S-01 GET /api/search 의 q 가 비었으면 [] 를 200 으로 돌려준다", async ({ request }) => {
    for (const u of ["/api/search?q=", "/api/search", "/api/search?q=%20%20"]) {
      const r = await request.get(u);
      expect(r.status(), u).toBe(200);
      expect(await r.json(), u).toEqual([]);
    }
  });
});
