// T159 §11 반응형 — 모든 화면 × 7개 폭 × 시연 3곳: ① 가로 넘침 0 ② 화면 밖 요소 0 ③ 사장님 주 버튼 56px 이상
// web 화면 = / · shop · ask · draft · plan · 지도 / app 화면 = profile · report · gu · gu/rules · check (없는 화면은 건너뜀)
// 한 화면만: RESP_ONLY=shop npx playwright test tests/e2e/s13-responsive.spec.ts
import { test, expect, type Page } from "@playwright/test";
import { encodeDoc, kstDate } from "../../src/lib/doccode";

const WIDTHS = [320, 360, 390, 430, 768, 1024, 1440];
const SHOPS = ["3200000-101-2012-00235", "3200000-101-2001-11507", "3200000-101-2005-00498"];
const code = encodeDoc({ shopId: SHOPS[0], area: 8.1, issued: kstDate() })!;
const ROUTES: [string, string[]][] = [
  ["home", ["/"]],
  ["shop", SHOPS.map((id) => `/shop/${id}`)],
  ["ask", SHOPS.map((id) => `/shop/${id}/ask`)],
  ["draft", SHOPS.map((id) => `/shop/${id}/draft?out=8`)],
  ["plan", SHOPS.map((id) => `/shop/${id}/plan`)],
  ["profile", SHOPS.map((id) => `/shop/${id}/profile`)],
  ["report", SHOPS.map((id) => `/shop/${id}/report`)],
  ["gu", ["/gu", "/gu/rules"]],
  ["check", ["/check", `/check/${code}`]],
];
const ONLY = process.env.RESP_ONLY?.split(",");

/** 사장님 주 버튼 — 아래 고정 버튼·「내 기록 지우기」·owner 부품 버튼 */
const BTN = '[data-testid="action-bar"] a, [data-testid="action-bar"] button, .owner-clear button, [class*="owner-module"][class*="btn"]';

async function measure(page: Page) {
  return page.evaluate((btnSel) => {
    const W = innerWidth;
    const over = document.documentElement.scrollWidth - W;
    const out: string[] = [];
    const hidden = (el: Element) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.display === "none" || cs.visibility === "hidden") return true;
        if (e.tagName === "DETAILS" && !(e as HTMLDetailsElement).open && e !== el && el.parentElement !== e) return true;
        if (e !== el && (cs.overflowX === "auto" || cs.overflowX === "scroll" || cs.overflowX === "hidden" || cs.overflow === "hidden")) {
          const r = e.getBoundingClientRect(); if (r.right <= W + 1) return true; // 감싼 상자 안 스크롤·잘림은 허용
        }
      }
      return false;
    };
    for (const el of document.querySelectorAll("body *")) {
      if (el.closest("svg") && el.tagName !== "svg") continue;
      if (el.closest(".maplibregl-map, .leaflet-container, [role=tooltip]")) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.right > W + 1 || r.left < -1) { if (!hidden(el)) out.push(`${el.tagName.toLowerCase()}.${(el.className && typeof el.className === "string" ? el.className : "").split(" ")[0]} ${Math.round(r.left)}~${Math.round(r.right)} 「${(el.textContent ?? "").trim().slice(0, 16)}」`); }
    }
    const small: string[] = [];
    for (const b of document.querySelectorAll(btnSel)) {
      const r = b.getBoundingClientRect(); if (!r.width || hidden(b)) continue;
      if (r.height < 55.5) small.push(`${Math.round(r.height)}px 「${(b.textContent ?? "").trim().slice(0, 16)}」`);
    }
    return { over, out: out.slice(0, 6), small: small.slice(0, 6) };
  }, BTN);
}

for (const [key, urls] of ROUTES) {
  if (ONLY && !ONLY.includes(key)) continue;
  test.describe(`반응형 @S-13 ${key}`, () => {
    for (const url of urls) {
      test(`T-170 @S-13 ${url} — 7개 폭 넘침·밖 요소·버튼`, async ({ page, request }) => {
        test.setTimeout(240_000);
        const st = (await request.get(url, { maxRedirects: 0 })).status();
        test.skip(st === 404, `${url} 아직 없음`);
        const bad: string[] = [];
        for (const w of WIDTHS) {
          await page.setViewportSize({ width: w, height: w < 700 ? 800 : 900 });
          await page.goto(url, { waitUntil: "load" });
          await page.waitForTimeout(url === "/" ? 2500 : 300);
          const m = await measure(page);
          if (m.over > 0) bad.push(`${w}px 가로 넘침 ${m.over}px`);
          if (m.out.length) bad.push(`${w}px 화면 밖: ${m.out.join(" / ")}`);
          if (m.small.length) bad.push(`${w}px 56px 미만 버튼: ${m.small.join(" / ")}`);
        }
        expect(bad, bad.join("\n")).toEqual([]);
      });
    }
  });
}
