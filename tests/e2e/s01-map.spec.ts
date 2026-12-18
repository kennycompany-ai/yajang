// S-01 지도 첫 화면·줌별 표시·가게/빈 곳/역 클릭·범례 (데스크톱 1440×900)
import { test, expect } from "@playwright/test";
import { ORD_TYPE } from "@/lib/seoul";
import { INITIAL, PARTNER, clickableShop, clickableStation, emptySpot, layerVis, mapDo, onScreen, openMap, waitIdle } from "./s01-helpers";


test.describe("지도 @S-01", () => {
  test.beforeEach(async ({ page }) => { await openMap(page); });

  test("REQ-A01 @S-01 (T-180) 첫 화면은 고른 가게 없이 남현동 근처 줌 17.5 — 검색으로 21C치킨을 고르면 확인서", async ({ page }) => {
    await page.goto("/");
    await page.waitForFunction(() => (window as any).__bm?.ready === true, null, { timeout: 60_000 });
    await expect(page.locator("aside.bm-panel")).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__bm.map.getZoom())).toBeGreaterThanOrEqual(17.5);
    await openMap(page);
    await expect(page.locator(".bm-name")).toHaveText(INITIAL.n);
    const z = await page.evaluate(() => (window as any).__bm.map.getZoom());
    expect(z).toBeGreaterThanOrEqual(17.5);
    expect(await onScreen(page, INITIAL.lon, INITIAL.lat)).toBe(true);
    const sel = await page.evaluate(() => (window as any).__bm.map.getFilter("shop-sel"));
    expect(JSON.stringify(sel)).toContain(INITIAL.id);
  });

  test("REQ-A02 @S-01 데스크톱: 머리띠 아래 화면 전체가 지도이고 가로 스크롤이 없다", async ({ page }) => {
    const r = await page.evaluate(() => {
      const h = document.querySelector("header")!.getBoundingClientRect();
      const b = document.querySelector(".bm")!.getBoundingClientRect();
      const c = document.querySelector(".bm-map canvas")!.getBoundingClientRect();
      return { hb: h.bottom, top: b.top, bottom: b.bottom, left: b.left, width: b.width, cw: c.width, ch: c.height,
        iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth };
    });
    expect(r.iw).toBe(1440);
    expect(Math.abs(r.top - r.hb)).toBeLessThanOrEqual(1);
    expect(r.bottom).toBe(r.ih);
    expect(r.left).toBe(0);
    expect(r.width).toBe(r.iw);
    expect(Math.round(r.cw)).toBe(r.iw);
    expect(Math.round(r.ch)).toBe(Math.round(r.ih - r.top));
    expect(r.sw).toBeLessThanOrEqual(r.iw);
  });

  test("REQ-A03 @S-01 줌 13 미만이면 25개 구를 조례 유형 색으로 칠하고 범례에 조례 유형 4가지를 보인다", async ({ page }) => {
    await mapDo(page, "jumpTo", { center: [126.99, 37.56], zoom: 10 });
    const r = await page.evaluate(() => {
      const m = (window as any).__bm.map;
      const gu = m.queryRenderedFeatures({ layers: ["gu-type"] });
      return { codes: new Set(gu.map((f: any) => f.properties.code)).size, shops: m.queryRenderedFeatures({ layers: ["shop"] }).length };
    });
    expect(r.codes).toBe(25);
    expect(r.shops).toBe(0);
    // 칠하는 색 = 구 코드 → 조례 유형 → ORD_TYPE 색 (관악구 auto · 노원구 disc 등 25개 전부)
    const c = await page.evaluate(async () => {
      const m = (window as any).__bm.map;
      const gu = await (await fetch("/boundary/seoul-gu.geojson")).json();
      const st = await (await fetch("/boundary/seoul-shops-stats.json")).json();
      const expr = m.getPaintProperty("gu-type", "fill-color") as unknown[];
      const pairs: Record<string, unknown> = {};
      for (let i = 2; i < expr.length - 1; i += 2) pairs[expr[i] as string] = expr[i + 1];
      const rendered = [...new Set(m.queryRenderedFeatures({ layers: ["gu-type"] }).map((f: any) => f.properties.code))] as string[];
      const byName = Object.fromEntries(gu.features.map((f: any) => [f.properties.name, f.properties.code]));
      return { head: expr.slice(0, 2), fallback: expr[expr.length - 1], pairs, rendered, types: Object.fromEntries(rendered.map((k) => [k, st.ordinances[k]?.type])), byName };
    });
    expect(c.head).toEqual(["match", ["get", "code"]]);
    expect(c.types[c.byName["관악구"]]).toBe("auto");
    expect(c.pairs[c.byName["관악구"]]).toBe(ORD_TYPE.auto.color);
    expect(c.types[c.byName["노원구"]]).toBe("disc");
    expect(c.pairs[c.byName["노원구"]]).toBe(ORD_TYPE.disc.color);
    // 조례가 있는 구(5곳)는 모두 그 유형 색. 조례 없는 구(20곳)는 표현식 기본값
    const withOrd = c.rendered.filter((k) => c.types[k]);
    expect(withOrd).toHaveLength(5);
    for (const code of withOrd) expect(c.pairs[code], code).toBe(ORD_TYPE[c.types[code]].color);
    // 조례 없는 구(20곳)는 표현식 기본값 = 범례 「옥외영업 조례 없음」 색 (투명 아님 — S-02 에서 고침)
    const noOrd = c.rendered.filter((k) => !c.types[k]);
    expect(noOrd).toHaveLength(20);
    expect(c.pairs[noOrd[0]]).toBeUndefined();
    expect(c.fallback).toBe(ORD_TYPE.none.color);
    const legend = page.locator("details.bm-legend");
    if (!(await legend.evaluate((d) => (d as HTMLDetailsElement).open))) await legend.locator("summary").click();
    await expect(legend.locator(".bm-lh")).toHaveText("구별 옥외영업(야장) 조례");
    await expect(legend).toContainText("25개 구 중 조례 있는 구 4 · 제정 예고 1 · 없는 구 20 — 구마다 규칙이 다릅니다"); // T-88
    await expect(legend.locator(".r")).toHaveText(["주거지역 자동 금지 조례", "민원 시 제한 조례", "조례 제정 예고 중", "옥외영업 조례 없음"]);
  });

  test("REQ-A04 @S-01 줌 13 이상이면 가게를 판정 색 점으로 보이고 범례에 판정 상태별 가게 수를 보인다", async ({ page }) => {
    await mapDo(page, "jumpTo", { center: [INITIAL.lon, INITIAL.lat], zoom: 15 });
    const r = await page.evaluate(() => {
      const m = (window as any).__bm.map;
      return { shops: m.queryRenderedFeatures({ layers: ["shop"] }).length, gu: m.queryRenderedFeatures({ layers: ["gu-type"] }).length,
        color: JSON.stringify(m.getPaintProperty("shop", "circle-color")) };
    });
    expect(r.shops).toBeGreaterThan(10);
    expect(r.gu).toBe(0);
    expect(r.color).toContain("limit23"); // 판정 상태로 색을 고른다
    const legend = page.locator("details.bm-legend");
    await legend.locator("summary").click();
    await expect(legend).toHaveAttribute("open", "");
    await expect(legend.locator(".bm-lh").first()).toContainText("가게 점 · 서울");
    const rows = legend.locator(".r:has(i.dot)");
    expect(await rows.count()).toBeGreaterThanOrEqual(4);
    await expect(rows.filter({ hasText: "조례상 밤 11시~아침 7시 바깥 영업 금지" }).locator("b")).toHaveText(/^[\d,]+$/);
  });

  test("REQ-A05 @S-01 가게 점을 누르면 그 가게 확인서를 열고 가게 땅은 검은 선, 맞닿은 도로는 파란 점선으로 강조한다", async ({ page }) => {
    const s = await clickableShop(page, [INITIAL.id]);
    expect(s, "누를 수 있는 가게 점").not.toBeNull();
    await page.mouse.click(s!.x, s!.y);
    await expect(page.locator(".bm-name")).toHaveText(s!.n);
    await waitIdle(page);
    const roads = s!.rd ? s!.rd.split(";").map((x) => x.split("|")[0]) : [];
    const r = await page.evaluate(() => {
      const m = (window as any).__bm.map;
      return { own: m.getFilter("hi-own"), road: m.getFilter("hi-road"), ownColor: m.getPaintProperty("hi-own", "line-color"),
        roadColor: m.getPaintProperty("hi-road", "line-color"), dash: m.getPaintProperty("hi-road", "line-dasharray"),
        ownN: m.queryRenderedFeatures({ layers: ["hi-own"] }).length, roadN: m.queryRenderedFeatures({ layers: ["hi-road"] }).length };
    });
    expect(r.own).toEqual(["==", ["get", "p"], s!.p]);
    expect(r.road).toEqual(["in", ["get", "p"], ["literal", roads]]);
    expect(r.ownColor).toBe("#1c1d1f");
    expect(r.roadColor).toBe("#2753b8");
    expect(r.dash).toBeTruthy();
    if (s!.p) expect(r.ownN).toBeGreaterThan(0);
    if (roads.length) expect(r.roadN).toBeGreaterThan(0);
  });

  test("REQ-A06 @S-01 가게·역이 아닌 빈 곳을 누르면 확인서와 비교 화면을 닫는다", async ({ page }) => {
    let e = await emptySpot(page);
    expect(e, "빈 곳").not.toBeNull();
    await page.mouse.click(e!.x, e!.y);
    await expect(page.locator("aside.bm-panel")).toHaveCount(0);
    // 비교 화면도 닫힌다
    await openMap(page);
    await page.locator(".bm-act button").click();
    await expect(page.locator(".bm-cmp")).toBeVisible();
    await waitIdle(page);
    e = await emptySpot(page);
    expect(e, "빈 곳(비교)").not.toBeNull();
    await page.mouse.click(e!.x, e!.y);
    await expect(page.locator("aside.bm-panel")).toHaveCount(0);
  });

  test("REQ-A07 @S-01 데스크톱: 가게를 고른 상태면 범례를 접고, 「범례」를 누르면 펼친다", async ({ page }) => {
    const legend = page.locator("details.bm-legend");
    await expect(legend).not.toHaveAttribute("open", /.*/);
    await legend.locator("summary").click();
    await expect(legend).toHaveAttribute("open", "");
    await expect(legend.locator(".body")).toBeVisible();
    // 다른 가게를 고르면 다시 접는다
    const s = await clickableShop(page, [INITIAL.id, PARTNER.id]);
    expect(s).not.toBeNull();
    await page.mouse.click(s!.x, s!.y);
    await expect(page.locator(".bm-name")).toHaveText(s!.n);
    await expect(legend).not.toHaveAttribute("open", /.*/);
  });

  test("REQ-A07 @S-01 데스크톱: 「범례」 펼침 처리가 가게 선택보다 늦게 와도 범례를 접는다 (부하 시 경합 회귀)", async ({ page }) => {
    const legend = page.locator("details.bm-legend");
    // 펼치기 클릭의 toggle 이벤트를 붙잡아 두었다가 가게 선택 뒤에 다시 보낸다 — 전체 검증(부하)에서 열린 채 남던 경합 재현
    await page.evaluate(() => {
      const d = document.querySelector("details.bm-legend")!;
      let held = false;
      d.addEventListener("toggle", (e) => { if (!held) { held = true; e.stopImmediatePropagation(); } }, { capture: true });
    });
    await legend.locator("summary").click();
    await expect(legend).toHaveAttribute("open", "");
    const s = await clickableShop(page, [INITIAL.id, PARTNER.id]);
    expect(s).not.toBeNull();
    await page.mouse.click(s!.x, s!.y);
    await expect(page.locator(".bm-name")).toHaveText(s!.n);
    await page.evaluate(() => document.querySelector("details.bm-legend")!.dispatchEvent(new Event("toggle")));
    await expect(legend).not.toHaveAttribute("open", /.*/);
  });

  test("REQ-A09 @S-01 공공데이터 지도에서 지하철역 점을 누르면 역 이름과 노선 칩을 말풍선으로 보인다", async ({ page }) => {
    await page.locator(".bm-base button", { hasText: "공공데이터 지도" }).click();
    await expect(page.locator(".bm-base button", { hasText: "공공데이터 지도" })).toHaveAttribute("aria-pressed", "true");
    await page.locator(".bm-x").click();
    await mapDo(page, "jumpTo", { center: [INITIAL.lon, INITIAL.lat], zoom: 16 });
    expect(await layerVis(page, "station-dot")).toBe("visible");
    const st = await clickableStation(page);
    expect(st, "누를 수 있는 역 점").not.toBeNull();
    await page.mouse.click(st!.x, st!.y);
    const pop = page.locator(".maplibregl-popup.bm-st");
    await expect(pop).toBeVisible();
    await expect(pop.locator("b").first()).toHaveText(st!.name);
    await expect(pop.locator(".chip")).toHaveText(st!.lines.split("|"));
  });
});
