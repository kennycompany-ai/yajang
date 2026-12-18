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

test.describe("PWA 완성·알림 @S-05 (T159 §12)", () => {
  test("T-170 @S-05 매니페스트 id·scope·스크린샷 좁은/넓은·바로가기 2개, sw.js 가 등록되고 화면을 맡는다", async ({ page, request }) => {
    const m = await (await request.get("/manifest.webmanifest")).json();
    expect(m.id).toBe("/");
    expect(m.scope).toBe("/");
    expect((m.screenshots as { form_factor: string }[]).map((x) => x.form_factor).sort()).toEqual(["narrow", "wide"]);
    for (const x of m.screenshots as { src: string }[]) expect((await request.get(x.src)).status(), x.src).toBe(200);
    expect((m.shortcuts as { url: string }[]).map((x) => x.url)).toEqual(["/", "/gu"]);
    const sw = await request.get("/sw.js");
    expect(sw.status()).toBe(200);
    expect(await sw.text()).toContain("notificationclick");
    await page.goto("/shop/3200000-101-2012-00235");
    await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration("/"))), { timeout: 20_000 }).toBe(true);
  });

  test("T-170 @S-05 알림 — 거절·미허용이면 화면 안 알림으로 대체, (OS 알림은 실기기 확인)", async ({ page }) => {
    await page.goto("/shop/3200000-101-2012-00235");
    // 화면 안 알림: 모듈과 같은 이벤트를 보내면 토스트가 뜬다
    await expect(async () => { // 화면이 다 뜰 때까지(이벤트 듣기 시작 전이면 다시 보냄)
      await page.evaluate(() => window.dispatchEvent(new CustomEvent("yj-notify", { detail: { title: "야장 길잡이", body: "30분 뒤(밤 11시)부터 가게 밖 영업이 안 돼요. 손님께 알리고 정리를 시작하세요" } })));
      await expect(page.getByTestId("inpage-notice")).toContainText("30분 뒤(밤 11시)부터", { timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    await page.getByTestId("inpage-notice").getByRole("button", { name: "확인" }).click();
    await expect(page.getByTestId("inpage-notice")).toHaveCount(0);
    // OS 알림(showNotification)은 헤드리스 크롬이 권한을 주지 않아 여기선 검사하지 않음 — 실기기 확인
  });

  test("T-170 @S-05 설치 버튼은 PC 에서 안 뜬다(주소창 설치 아이콘 사용)", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => { const e = new Event("beforeinstallprompt"); Object.assign(e, { prompt: async () => {}, userChoice: Promise.resolve({ outcome: "dismissed" }) }); window.dispatchEvent(e); });
    await expect(page.getByTestId("pwa-install")).toHaveCount(0);
  });
});
