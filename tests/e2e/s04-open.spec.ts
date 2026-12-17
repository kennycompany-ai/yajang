// S-04 로그인 없이 처음 연 브라우저에서 열리는지
import { test, expect } from "@playwright/test";
import { INITIAL, openMap } from "./s01-helpers";

test.describe("로그인 없이 열기 @S-04", () => {
  test("REQ-I05 @S-04 쿠키·저장소가 빈 새 브라우저에서 /·/sources·/gu 가 200 이고 대표 가게 확인서가 보인다", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    try {
      expect(await ctx.cookies()).toEqual([]);
      for (const p of ["/", "/sources", "/gu"]) {
        const r = await page.goto(p, { timeout: 60_000 });
        expect(r!.status(), p).toBe(200);
        expect(new URL(page.url()).pathname, `${p} 가 다른 곳(로그인 등)으로 넘어가지 않는다`).toBe(p);
      }
      // 처음 열면 대표 가게 확인서가 뜬다 (저장된 선택 없이)
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
      await ctx.clearCookies();
      await openMap(page);
      const card = page.locator("aside.bm-panel");
      await expect(card).toBeVisible();
      await expect(card.locator(".bm-name")).toHaveText(INITIAL.n);
      await expect(page.getByText(/로그인|비밀번호/)).toHaveCount(0);
    } finally {
      await ctx.close();
    }
  });
});
