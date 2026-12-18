// T-85 서울 달빛야장 1기 레이어 — 켜고 끄기 · 가게 확대 단계에서 숨김 · 누르면 이름·출처
import { test, expect } from "@playwright/test";
import { openMap, mapDo, waitIdle } from "./s01-helpers";

test.describe("달빛야장 레이어 @S-06", () => {
  test("@S-06 기본 켜짐, 서울 전체에서 6곳이 보이고 줌 15+ 에서는 숨고, 끄면 사라진다", async ({ page }) => {
    await openMap(page);
    const box = page.locator(".bm-dal input");
    await expect(box).toBeChecked();
    // 가게 확대 단계(첫 화면 줌 18) — 달빛야장 점이 그려지지 않는다
    expect(await page.evaluate(() => (window as any).__bm.map.queryRenderedFeatures({ layers: ["dal-dot"] }).length)).toBe(0);
    await mapDo(page, "jumpTo", { center: [127.0, 37.56], zoom: 10.5 });
    await waitIdle(page);
    const n = await page.evaluate(() => new Set((window as any).__bm.map.queryRenderedFeatures({ layers: ["dal-dot"] }).map((f: any) => f.properties.name)).size);
    expect(n).toBe(6);
    await box.uncheck();
    await expect.poll(() => page.evaluate(() => (window as any).__bm.map.getLayoutProperty("dal-dot", "visibility"))).toBe("none");
  });

  test("@S-06 점을 누르면 상권 이름·출처 링크 팝업, 판정 말 없음 (역 점과 겹친 창동 포함)", async ({ page }) => {
    await openMap(page);
    await mapDo(page, "jumpTo", { center: [127.0, 37.56], zoom: 10.5 });
    await waitIdle(page);
    const pt = await page.evaluate(() => {
      const m = (window as any).__bm.map;
      const fs = m.queryRenderedFeatures({ layers: ["dal-dot"] });
      const f = fs.find((x: any) => String(x.properties.name).startsWith("창동")) ?? fs[0];
      const q = m.project(f.geometry.coordinates); const r = m.getCanvas().getBoundingClientRect();
      return { x: r.left + q.x, y: r.top + q.y };
    });
    await page.mouse.click(pt.x, pt.y);
    const pop = page.locator(".maplibregl-popup");
    await expect(pop).toContainText("서울 달빛야장 1기");
    await expect(pop).toContainText("창동");
    await expect(pop).toContainText("도봉구 — 구 옥외영업 조례 없음 · 가게마다 신고·땅 주인 확인"); // T-88
    await expect(pop.locator("a")).toHaveAttribute("href", /^https:\/\//);
    await expect(pop).not.toContainText(/가능|허용|구역 안/);
  });
});
