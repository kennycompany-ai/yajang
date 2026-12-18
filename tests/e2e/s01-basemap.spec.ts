// S-01 바탕지도 전환·브이월드 실패 대체·기본 바탕 설정
// 설정 파일(.next-e2e/e2e-settings.json)을 바꾸는 테스트가 있어 이 파일은 순서대로 돈다. 끝나면 vworld 로 되돌린다.
import { test, expect, type APIRequestContext } from "@playwright/test";
import { PNG_1PX, layerVis, openMap } from "./s01-helpers";

test.describe.configure({ mode: "serial" });

const ADMIN_PW = process.env.E2E_ADMIN_PW ?? ""; // playwright.config.ts 가 실행마다 만든 값
const adminLogin = async (request: APIRequestContext) => {
  const r = await request.post("/api/admin/login", { form: { password: ADMIN_PW }, maxRedirects: 0 });
  expect(r.status()).toBe(303);
};
const setBasemap = async (request: APIRequestContext, basemap: string) => {
  await adminLogin(request);
  return request.post("/api/settings", { form: { basemap }, maxRedirects: 0 });
};
const btn = (page: import("@playwright/test").Page, label: string) => page.locator(".bm-base button", { hasText: label });

test.describe("바탕지도 @S-01", () => {
  test.beforeAll(async ({ request }) => { expect((await setBasemap(request, "vworld")).status()).toBe(303); });
  test.afterAll(async ({ request }) => { await setBasemap(request, "vworld"); });

  test("REQ-C01 @S-01 브이월드 키가 있으면 바탕 3가지 버튼을 보이고 누른 바탕으로 바꾼다", async ({ page }) => {
    // 외부 타일은 1px 그림으로 대신 — 브이월드 서버 상태와 무관하게 전환만 확인
    await page.route("**/api.vworld.kr/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: PNG_1PX }));
    await openMap(page);
    await expect(page.locator(".bm-base button")).toHaveText(["일반지도", "항공사진", "공공데이터 지도"]);
    for (const b of await page.locator(".bm-base button").all()) await expect(b).toBeEnabled();
    await expect(btn(page, "일반지도")).toHaveAttribute("aria-pressed", "true");

    await btn(page, "항공사진").click();
    await expect(btn(page, "항공사진")).toHaveAttribute("aria-pressed", "true");
    await expect(btn(page, "일반지도")).toHaveAttribute("aria-pressed", "false");
    expect([await layerVis(page, "v-sat"), await layerVis(page, "v-hyb"), await layerVis(page, "v-base"), await layerVis(page, "station-dot")])
      .toEqual(["visible", "visible", "none", "none"]);

    await btn(page, "공공데이터 지도").click();
    await expect(btn(page, "공공데이터 지도")).toHaveAttribute("aria-pressed", "true");
    expect([await layerVis(page, "v-sat"), await layerVis(page, "v-base"), await layerVis(page, "station-dot"), await layerVis(page, "bg")])
      .toEqual(["none", "none", "visible", "visible"]);

    await btn(page, "일반지도").click();
    await expect(btn(page, "일반지도")).toHaveAttribute("aria-pressed", "true");
    expect([await layerVis(page, "v-base"), await layerVis(page, "v-sat"), await layerVis(page, "station-dot")])
      .toEqual(["visible", "none", "none"]);
    await expect(page.locator(".bm-notice")).toHaveCount(0);
  });

  test("REQ-C02 @S-01 브이월드 타일이 연달아 실패하면 공공데이터 지도로 바꾸고 안내를 보인다", async ({ page }) => {
    let fails = 0;
    await page.route("**/api.vworld.kr/**", (r) => { fails++; return r.fulfill({ status: 500, body: "" }); });
    await openMap(page);
    await expect(page.locator(".bm-notice")).toHaveText("브이월드 지도를 불러오지 못해 공공데이터 지도로 바꿨습니다");
    await expect(btn(page, "공공데이터 지도")).toHaveAttribute("aria-pressed", "true");
    expect(await layerVis(page, "v-base")).toBe("none");
    expect(await layerVis(page, "station-dot")).toBe("visible");
    expect(fails).toBeGreaterThanOrEqual(3);
  });

  test("REQ-C04 @S-01 /admin 에서 기본 바탕을 저장하면 ?saved=1 로 303 이동하고 다음 / 접속부터 그 바탕으로 시작한다", async ({ page, request }) => {
    await page.route("**/api.vworld.kr/**", (r) => r.fulfill({ status: 200, contentType: "image/png", body: PNG_1PX }));
    try {
      // 상대 경로 Location
      const r = await setBasemap(request, "satellite");
      expect(r.status()).toBe(303);
      expect(r.headers()["location"]).toBe("/admin?saved=1");
      await openMap(page);
      await expect(btn(page, "항공사진")).toHaveAttribute("aria-pressed", "true");

      // 화면 폼으로 저장
      await page.goto("/admin");
      await page.locator('input[name=password]').fill(ADMIN_PW);
      await page.getByRole("button", { name: "로그인" }).click();
      await page.locator('input[name=basemap][value=own]').check();
      await page.getByRole("button", { name: "저장" }).click();
      await expect(page).toHaveURL(/\/admin\?saved=1$/);
      await expect(page.getByText("저장했습니다.")).toBeVisible();
      await expect(page.locator('input[name=basemap][value=own]')).toBeChecked();
      await openMap(page);
      await expect(btn(page, "공공데이터 지도")).toHaveAttribute("aria-pressed", "true");
    } finally {
      expect((await setBasemap(request, "vworld")).status()).toBe(303);
    }
    await openMap(page);
    await expect(btn(page, "일반지도")).toHaveAttribute("aria-pressed", "true");
  });

  test("REQ-C05 @S-01 POST /api/settings 의 basemap 이 3가지 밖이면 저장하지 않고 ?err=1 로 303 이동한다", async ({ page, request }) => {
    await adminLogin(request);
    for (const form of [{ basemap: "google" }, { basemap: "" }, {} as Record<string, string>]) {
      const r = await request.post("/api/settings", { form, maxRedirects: 0 });
      expect(r.status(), JSON.stringify(form)).toBe(303);
      expect(r.headers()["location"]).toBe("/admin?err=1");
    }
    await page.goto("/admin");
    await page.locator('input[name=password]').fill(ADMIN_PW);
    await page.getByRole("button", { name: "로그인" }).click();
    await page.goto("/admin?err=1");
    await expect(page.getByText("저장하지 못했습니다")).toBeVisible();
    await expect(page.locator('input[name=basemap][value=vworld]')).toBeChecked(); // 그대로
  });

  test("REQ-C06 @S-01 /admin 은 로그인 전엔 로그인 화면만, 틀리면 저장 불가, 메뉴에 관리자 링크 없음", async ({ page, playwright }) => {
    const anon = await playwright.request.newContext({ baseURL: test.info().project.use.baseURL });
    try {
      const html = await (await anon.get("/admin")).text();
      expect(html).toContain("관리자 로그인");
      expect(html).not.toContain('name="basemap"');
      expect((await anon.post("/api/settings", { form: { basemap: "own" }, maxRedirects: 0 })).status()).toBe(401);
      const bad = await anon.post("/api/admin/login", { form: { password: "wrong-password" }, maxRedirects: 0 });
      expect(bad.headers()["location"]).toBe("/admin?fail=1");
      expect((await anon.get("/gu/settings")).status()).toBe(404);
    } finally { await anon.dispose(); }
    await page.goto("/gu");
    await expect(page.locator('header a[href="/admin"], header a[href="/gu/settings"]')).toHaveCount(0);
    // 로그인 → 설정 화면 → 로그아웃 → 다시 로그인 화면
    await page.goto("/admin");
    await page.locator('input[name=password]').fill(ADMIN_PW);
    await page.getByRole("button", { name: "로그인" }).click();
    await expect(page.locator('input[name=basemap]')).toHaveCount(3);
    await page.getByRole("button", { name: "로그아웃" }).click();
    await expect(page.getByRole("heading", { name: "관리자 로그인" })).toBeVisible();
  });
});
