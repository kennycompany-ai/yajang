// S-01 공용 도우미 — 지도 준비 대기·지도 좌표 클릭·가게 검색 선택
import { expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

export const INITIAL = { id: "3200000-101-2017-00387", n: "21C치킨", lon: 126.978471, lat: 37.475794 };
export const PARTNER = { id: "3200000-101-2026-00373", n: "돌고래양꼬치" };
export const PNG_1PX = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

type Row = [string, string, string, number, number, string, string];
let rows: Row[] | null = null;
/** basemap/shops-index.json 에서 판정 상태별 첫 가게 (검색칸에 넣을 질의 포함) */
export function shopOf(st: string) {
  rows ??= JSON.parse(readFileSync("basemap/shops-index.json", "utf-8")) as Row[];
  const r = rows.find((x) => x[5] === st);
  if (!r) throw new Error(`판정 ${st} 가게 없음`);
  return { id: r[0], n: r[1], a: r[2], lon: r[3], lat: r[4], st: r[5], q: (r[1] + r[2]).replace(/\s+/g, "") };
}

/** `/` 를 열고 지도 준비 → 대표 가게(21C치킨)를 검색으로 골라 확인서가 뜰 때까지 (T-180: 시작 가게 없음) */
export async function openMap(page: Page, pick = true) {
  await page.goto("/");
  await page.waitForFunction(() => (window as unknown as { __bm?: { ready: boolean } }).__bm?.ready === true, null, { timeout: 60_000 });
  await waitIdle(page);
  if (!pick) return;
  await pickBySearch(page, "21C치킨", INITIAL.n);
  await expect(page.locator("aside.bm-panel")).toBeVisible({ timeout: 60_000 });
}

/** 지도가 움직임·타일 로딩을 마칠 때까지 */
export async function waitIdle(page: Page) {
  await page.evaluate(() => new Promise<void>((res) => {
    const m = (window as any).__bm.map;
    const t = setTimeout(res, 20_000);
    const done = () => { clearTimeout(t); res(); };
    if (!m.isMoving() && m.areTilesLoaded() && m.loaded()) { setTimeout(done, 300); return; }
    m.once("idle", done);
  }));
}

/** 지도 메서드 호출 (jumpTo 등) 후 idle 까지 */
export async function mapDo(page: Page, fn: string, arg: unknown) {
  await page.evaluate(([f, a]) => { (window as any).__bm.map[f as string](a); }, [fn, arg] as const);
  await waitIdle(page);
}

/** 화면 위 버튼·패널에 가리지 않은 캔버스 위 점인지 (페이지 좌표 반환용) */
const SAFE = `
  const m = window.__bm.map, c = m.getCanvas(), rc = c.getBoundingClientRect();
  const onCanvas = (x, y) => { const e = document.elementFromPoint(rc.left + x, rc.top + y); return e === c; };
  const clear = (x, y) => [[0,0],[-6,0],[6,0],[0,-6],[0,6]].every(([dx, dy]) => onCanvas(x + dx, y + dy));
`;

/** 지금 화면에 그려진 가게 점 중 클릭으로 고를 수 있는 것 하나 */
export async function clickableShop(page: Page, exclude: string[] = []) {
  return page.evaluate(([code, ex]) => {
    // eslint-disable-next-line no-new-func
    return new Function("ex", `${code}
      const fs = m.queryRenderedFeatures({ layers: ["shop"] });
      for (const f of fs) {
        if (ex.includes(f.properties.id)) continue;
        const p = m.project(f.geometry.coordinates);
        if (p.x < 40 || p.y < 40 || p.x > c.clientWidth - 40 || p.y > c.clientHeight - 40 || !clear(p.x, p.y)) continue;
        const top = m.queryRenderedFeatures([[p.x - 4, p.y - 4], [p.x + 4, p.y + 4]], { layers: ["shop", "station-dot"] });
        if (top.length !== 1 || top[0].properties.id !== f.properties.id) continue;
        return { x: rc.left + p.x, y: rc.top + p.y, id: f.properties.id, n: f.properties.n, p: f.properties.p, rd: f.properties.rd };
      }
      return null;`)(ex);
  }, [SAFE, exclude] as const) as Promise<{ x: number; y: number; id: string; n: string; p: string; rd: string } | null>;
}

/** 가게·역이 없는 빈 곳 하나 */
export async function emptySpot(page: Page) {
  return page.evaluate((code) => new Function(`${code}
    for (let y = 120; y < c.clientHeight - 60; y += 37) for (let x = 60; x < c.clientWidth - 60; x += 41) {
      if (!clear(x, y)) continue;
      if (m.queryRenderedFeatures([[x - 20, y - 20], [x + 20, y + 20]], { layers: ["shop", "station-dot"] }).length) continue;
      return { x: rc.left + x, y: rc.top + y };
    }
    return null;`)(), SAFE) as Promise<{ x: number; y: number } | null>;
}

/** 지하철역 점 하나 (공공데이터 지도에서) */
export async function clickableStation(page: Page) {
  return page.evaluate((code) => new Function(`${code}
    for (const f of m.queryRenderedFeatures({ layers: ["station-dot"] })) {
      const p = m.project(f.geometry.coordinates);
      if (p.x < 40 || p.y < 40 || p.x > c.clientWidth - 40 || p.y > c.clientHeight - 40 || !clear(p.x, p.y)) continue;
      return { x: rc.left + p.x, y: rc.top + p.y, name: f.properties.name, lines: f.properties.lines };
    }
    return null;`)(), SAFE) as Promise<{ x: number; y: number; name: string; lines: string } | null>;
}

/** 검색칸으로 가게를 찾아 첫 결과를 골라 확인서를 연다 */
export async function pickBySearch(page: Page, q: string, name: string) {
  await page.locator(".bm-search input").fill(q);
  const hit = page.locator(".bm-hits button").first();
  await expect(hit).toBeVisible();
  await hit.click();
  await expect(page.locator(".bm-name")).toHaveText(name, { timeout: 60_000 });
  await waitIdle(page);
}

/** 화면 좌표가 지도 캔버스 안인가 */
export async function onScreen(page: Page, lon: number, lat: number) {
  return page.evaluate(([lo, la]) => {
    const m = (window as any).__bm.map, p = m.project([lo, la]), c = m.getCanvas();
    return p.x >= 0 && p.y >= 0 && p.x <= c.clientWidth && p.y <= c.clientHeight;
  }, [lon, lat] as const);
}

export const layerVis = (page: Page, id: string) =>
  page.evaluate((i) => (window as any).__bm.map.getLayoutProperty(i, "visibility") ?? "visible", id);

/** 사장님 확인서의 「더 보기 — 신고서·서식·땅 주인」 펼치기 (T159 §7 이후 ①~④ 표는 접힘 안) */
export async function openDetail(page: Page) {
  const d = page.locator('[data-testid="bm-detail"] details').first();
  if (!(await d.evaluate((e) => (e as HTMLDetailsElement).open))) await d.locator("summary").first().click();
}
