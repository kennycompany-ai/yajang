// S-01 휴대폰 390×844 — 화면 채움·범례 접힘
import { test, expect } from "@playwright/test";
import { openMap } from "./s01-helpers";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test.describe("휴대폰 @S-01", () => {
  test.beforeEach(async ({ page }) => { await openMap(page); });

  test("REQ-A02 @S-01 휴대폰: 머리띠 아래 화면 전체가 지도이고 가로 스크롤이 없다", async ({ page }) => {
    const r = await page.evaluate(() => {
      const h = document.querySelector("header")!.getBoundingClientRect();
      const b = document.querySelector(".bm")!.getBoundingClientRect();
      return { hb: h.bottom, top: b.top, bottom: b.bottom, left: b.left, width: b.width, iw: innerWidth, ih: innerHeight,
        sw: document.documentElement.scrollWidth };
    });
    expect(r.iw).toBe(390);
    expect(Math.abs(r.top - r.hb)).toBeLessThanOrEqual(1);
    expect(r.bottom).toBe(r.ih);
    expect(r.left).toBe(0);
    expect(r.width).toBe(r.iw);
    expect(r.sw).toBeLessThanOrEqual(r.iw);
  });

  test("REQ-A07 @S-01 휴대폰: 범례는 처음부터 접혀 있고 「범례」를 누르면 펼친다", async ({ page }) => {
    const legend = page.locator("details.bm-legend");
    await expect(legend).not.toHaveAttribute("open", /.*/);
    await page.locator(".bm-x").click(); // 확인서를 닫아야 범례가 보인다
    await expect(legend).toBeVisible();
    await expect(legend).not.toHaveAttribute("open", /.*/);
    await legend.locator("summary").click();
    await expect(legend).toHaveAttribute("open", "");
    await expect(legend.locator(".body")).toBeVisible();
  });
});
