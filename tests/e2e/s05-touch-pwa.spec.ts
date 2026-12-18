// 운영 후 개선 — 가게 점 근처를 눌러도 고르기 · 홈 화면에 추가(PWA)
import { test, expect } from "@playwright/test";
import { INITIAL, openMap } from "./s01-helpers";

test.describe("점 근처 클릭 · PWA @S-01", () => {
  test("REQ-A10 @S-01 가게 점에서 몇 px 떨어진 곳을 눌러도 가장 가까운 가게 확인서가 열린다", async ({ page }) => {
    await openMap(page);
    await page.locator(".bm-x").first().click();
    await expect(page.locator("aside.bm-panel")).toHaveCount(0);
    const pt = await page.evaluate((id) => {
      const m = (window as unknown as { __bm: { map: { queryRenderedFeatures: (o: unknown) => { properties: { id: string }; geometry: { coordinates: [number, number] } }[]; project: (c: [number, number]) => { x: number; y: number }; getContainer: () => HTMLElement } } }).__bm.map;
      const f = m.queryRenderedFeatures({ layers: ["shop"] }).find((x) => x.properties.id === id)!;
      const q = m.project(f.geometry.coordinates); const r = m.getContainer().getBoundingClientRect();
      return { x: q.x + r.left, y: q.y + r.top };
    }, INITIAL.id);
    // 대표 가게 점 바로 아래 8px (점 반지름 밖) — 이웃 가게는 더 멀다
    await page.mouse.click(pt.x, pt.y + 8);
    await expect(page.locator("aside.bm-panel .bm-name")).toHaveText(INITIAL.n);
  });

  test("REQ-I06 @S-01 매니페스트(이름·standalone·아이콘 192·512·maskable)와 아이콘 파일·애플 아이콘 링크가 있다", async ({ page, request }) => {
    const r = await request.get("/manifest.webmanifest");
    expect(r.status()).toBe(200);
    const m = await r.json();
    expect(m.name).toBe("야장 길잡이");
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/");
    const sizes = (m.icons as { src: string; sizes: string; purpose?: string }[]).map((i) => `${i.sizes}:${i.purpose ?? "any"}`);
    expect(sizes).toEqual(expect.arrayContaining(["192x192:any", "512x512:any", "512x512:maskable"]));
    for (const i of m.icons as { src: string }[]) expect((await request.get(i.src)).status(), i.src).toBe(200);
    await page.goto("/sources");
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
    expect((await request.get("/icons/apple-touch-icon.png")).status()).toBe(200);
  });
});
