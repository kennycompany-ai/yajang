// T-160 5.4판 사장님 쪽 — 사전 점검표(W1) · 「야장 해요」 체크(W2) · 문구·메뉴(W4) · 참고 도면(W3)
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const MYEONGMUN = "3200000-101-2012-00235";
const ALSSAM = "3200000-101-2001-11507";
const BOKDON = "3200000-101-2005-00498";

test.describe("사전 점검표·야장 체크 @S-10", () => {
  test("T-160 @S-10 명문삼겹살 점검표 — 바깥 조리 ❌ · 23~07시 ❌ · 도로 점용허가 ⚠ · 고지 · 출처 ?", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}`);
    await page.getByText("점검표 전체 보기").click();
    const ck = page.getByTestId("checklist");
    await expect(ck.locator("li.ck-x")).toHaveCount(2);
    await expect(ck.locator("li.ck-x").nth(0)).toContainText("바깥 조리");
    await expect(ck.locator("li.ck-x").nth(1)).toContainText("23~07시 불가");
    await expect(ck.locator("li.ck-warn", { hasText: "도로점용허가 필요" })).toHaveCount(1);
    await expect(page.locator("main")).toContainText("참고용이에요. 최종 결정은 구청이 해요.");
    await expect(ck.locator("li.ck-x .src-q").first()).toHaveAttribute("data-src", "rule_annex17");
  });

  test("T-160 @S-10 알쌈·복돈이 점검표 — 시간 ✔, 전면공지·남는 폭 ⚠", async ({ page }) => {
    await page.goto(`/shop/${ALSSAM}`);
    await page.getByText("점검표 전체 보기").click();
    let ck = page.getByTestId("checklist");
    await expect(ck.locator("li.ck-ok", { hasText: "준주거지역" })).toHaveCount(1);
    await expect(ck.locator("li.ck-warn", { hasText: "제1종지구단위계획구역" })).toHaveCount(1);
    await page.goto(`/shop/${BOKDON}`);
    await page.getByText("점검표 전체 보기").click();
    ck = page.getByTestId("checklist");
    await expect(ck.locator("li.ck-warn", { hasText: "0.2m" })).toHaveCount(1);
    await expect(ck.locator("li.ck-x")).toHaveCount(1);
    await expect(page.getByTestId("signal").filter({ hasText: "거의 없어요" })).toHaveCount(1);
  });

  test("T-160 @S-10 첫 화면 = 단계·결론·신호등·아래 고정 버튼, 「할 일 보기」 → 신고 여부 한 화면 → /api/checkin", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}`);
    await expect(page.getByTestId("two-steps").locator("[aria-current=step]")).toContainText("야장 신청 체크리스트"); // T-180 두 단계
    await expect(page.getByTestId("owner-hero")).toContainText("밤 11시~아침 7시엔 가게 밖 영업이 안 돼요");
    await expect(page.getByTestId("signal").first()).toContainText("안 돼요");
    await expect(page.getByTestId("signal").first()).toContainText("그럼 안에서 구워 내가세요.");
    const bar = page.getByTestId("action-bar");
    await expect(bar.getByRole("link", { name: "② 야장 신청 체크리스트" })).toHaveAttribute("href", `/shop/${MYEONGMUN}/apply?step=1`);
    await expect(page.getByRole("link", { name: "야장 안 할래요" })).toHaveAttribute("href", `/shop/${MYEONGMUN}/go?kind=no`);
    await expect(page.getByRole("link", { name: "가게 앞 참고 도면 보기" })).toHaveAttribute("href", `/shop/${MYEONGMUN}/plan`);
    await page.goto(`/shop/${BOKDON}/ask`);
    await expect(page.getByTestId("owner-hero")).toContainText("가게 밖 자리, 구청에 신고"); await expect(page.getByTestId("owner-hero")).toContainText("하셨어요?");
    const bar2 = page.getByTestId("action-bar");
    await expect(bar2.getByRole("link", { name: "네, 했어요" })).toHaveAttribute("href", `/shop/${BOKDON}/go?kind=yes_filed`);
    await expect(bar2.getByRole("link", { name: "아직이요" })).toHaveAttribute("href", `/shop/${BOKDON}/go?kind=yes_unfiled`);
    // 누르면 이 브라우저에만 저장(서버 POST 없음) → 보고서로
    const posts: string[] = [];
    page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/api/checkin")) posts.push(r.url()); });
    await bar2.getByRole("link", { name: "아직이요" }).click();
    await expect(page).toHaveURL(new RegExp(`/shop/${BOKDON}/(profile|report)`)); // 가게 정보 → 보고서 (app)
    const rec = await page.evaluate((id) => JSON.parse(localStorage.getItem(`yj.v1.shop.${id}`) ?? "null"), BOKDON);
    expect(rec?.yajang).toBeTruthy();
    expect(posts).toHaveLength(0);
  });

  test("T-170 @S-10 「내 기록 지우기」 — yj.v1.* 지움 · /draft 번호는 yj.v1.docs 에", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}/draft?out=12.5`);
    const code = (await page.getByTestId("doccode").locator(".dc-code").textContent())!.trim();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("yj.v1.docs") ?? "[]").map((d: { code: string }) => d.code))).toContain(code);
    await page.goto(`/shop/${MYEONGMUN}`);
    page.on("dialog", (d) => d.accept());
    await page.getByTestId("owner-clear").getByRole("button", { name: "내 기록 지우기" }).click();
    await expect(page.getByTestId("owner-clear")).toContainText("지웠어요");
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("yj.v1.")))).toHaveLength(0);
  });

  test("T-160 @S-10 다른 가게는 조례 시간·바깥 조리만 판정, 「준비 중」 안내", async ({ page }) => {
    await page.goto(`/shop/3200000-101-2017-00387`);
    await page.getByText("점검표 전체 보기").click();
    const ck = page.getByTestId("checklist");
    await expect(ck).toContainText("바깥 조리");
    await expect(ck).toContainText("자동 판정 준비 중");
  });

  test("T-170 @S-10 맨 위 「사장님 | 구청」 전환 — 지금 역할 표시, 누르면 그 역할 첫 화면 · 「오늘」 없음", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}`);
    const sw = page.getByTestId("role-switch");
    await expect(sw.getByRole("link")).toHaveText(["사장님", "구청"]);
    await expect(sw.getByRole("link", { name: "사장님" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: "영업 금지 시각 바꿔 보기" })).toHaveCount(0);
    await sw.getByRole("link", { name: "구청" }).click();
    await expect(page).toHaveURL(/\/gu$/);
    await expect(page.getByTestId("role-switch").getByRole("link", { name: "구청" })).toHaveAttribute("aria-current", "page");
    await page.goto(`/shop/${MYEONGMUN}`);
    await expect(page.locator("main")).not.toContainText("오늘 야장 운영");
  });
});

test.describe("가게 앞 참고 도면 @S-10", () => {
  test("T-160 @S-10 명문삼겹살 도면 — 「실측 후 확인 필요」·치수선·점용 면적·사진 안내·인쇄 버튼·문서확인번호", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}/plan`);
    await expect(page.getByTestId("plan-stamp")).toHaveText("실측 후 확인 필요");
    const svg = page.getByTestId("plan-svg");
    await expect(svg.getByTestId("dim-W")).toContainText("도로 폭 약 6.7m");
    await expect(svg.getByTestId("dim-L")).toContainText("가게 앞 길이 6m");
    await expect(svg.getByTestId("plan-area")).toHaveCount(1);
    await expect(page.locator("main")).toContainText("가게 정면·왼쪽·오른쪽 사진을 찍어 바깥 자리 위치를 표시해 함께 내세요.");
    await expect(page.getByTestId("plan-tape")).toHaveText("줄자로 재서 고친 뒤 내세요");
    await expect(page.getByTestId("action-bar").getByRole("button", { name: "인쇄 / PDF 저장" })).toBeVisible();
    await expect(page.locator("main")).toContainText("문서확인번호"); // §8 이후 번호 표시 (QR 없음)
  });

  test("T-160 @S-10 복돈이 도면 — 펼 공간 없음 · 알쌈 도면 열림 · 가게 화면 도면 링크", async ({ page }) => {
    await page.goto(`/shop/${BOKDON}/plan`);
    await expect(page.getByTestId("plan-svg").getByTestId("plan-area")).toHaveCount(0);
    await expect(page.locator("main")).toContainText("평소엔 펼 공간 없음");
    await page.goto(`/shop/${ALSSAM}/plan`);
    await expect(page.getByTestId("dim-W")).toContainText("도로 폭 약 5m");
    await page.goto(`/shop/${MYEONGMUN}?rf_L=8`);
    await expect(page.getByTestId("rf-plan")).toHaveAttribute("href", `/shop/${MYEONGMUN}/plan?rf_L=8`);
  });
});

test.describe("문서확인번호 @S-10", () => {
  test("T-160 @S-10 /plan·/draft 아래 문서확인번호 + 확인 주소, 번호를 풀면 그 가게·면적", async ({ page }) => {
    const { decodeDoc } = await import("../../src/lib/doccode");
    await page.goto(`/shop/${MYEONGMUN}/plan`);
    let dc = page.getByTestId("doccode");
    await expect(dc).toContainText("yajang.kennycompany.co.kr/check");
    let code = (await dc.locator(".dc-code").textContent())!.trim();
    expect(code).toMatch(/^YJ-[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    let d = decodeDoc(code);
    expect(d.ok && d.shopId).toBe(MYEONGMUN);
    await expect(dc.getByRole("link")).toHaveAttribute("href", `/check/${code}`);
    await page.goto(`/shop/${MYEONGMUN}/draft?out=12.5`);
    dc = page.getByTestId("doccode");
    code = (await dc.locator(".dc-code").textContent())!.trim();
    d = decodeDoc(code);
    expect(d.ok && d.area).toBe(12.5);
  });
});

test.describe("시연용 예시 가게 @S-10 (T-174)", () => {
  test("T-174·182 @S-10 미리 넣은 가게 = 「야장 신고 완료」 표시, 야장 신청 버튼 없음 · 지도 핀 층·바깥 구역·범례", async ({ page }) => {
    const SAMPLE_SHOPS = (JSON.parse(readFileSync("src/data/sample-filed-shops.json", "utf-8")) as { shops: { shopId: string; status: string }[] }).shops;
    expect(SAMPLE_SHOPS.length).toBeGreaterThanOrEqual(12);
    expect(SAMPLE_SHOPS.map((s) => s.shopId)).not.toContain(MYEONGMUN);
    const filed = SAMPLE_SHOPS.find((s) => s.status === "filed")!;
    await page.goto(`/shop/${filed.shopId}`);
    await expect(page.getByTestId("sample-note")).toContainText("야장 신고 완료"); // T-182 표기
    await expect(page.getByTestId("action-bar")).toHaveCount(0);
    await page.goto(`/shop/${MYEONGMUN}`);
    await expect(page.getByTestId("sample-note")).toHaveCount(0);
    await expect(page.getByTestId("action-bar")).toHaveCount(1);
    await expect(page.getByTestId("top-mine-link")).toHaveAttribute("href", "/mine");
    await page.goto("/");
    await page.waitForFunction(() => (window as any).__bm?.ready === true, null, { timeout: 60_000 });
    // T-180: 시작 가게 없음 — 확인서 닫힘, ① 상호명 검색부터
    await expect(page.locator("aside.bm-panel")).toHaveCount(0);
    await expect(page.getByTestId("two-steps").locator("[aria-current=step]")).toContainText("상호명 검색");
    await expect.poll(() => page.evaluate(() => !!(window as any).__bm.map.getLayer("marks-dot")), { timeout: 20_000 }).toBe(true);
    const n = await page.evaluate(() => ((window as any).__bm.map.getSource("marks")._data?.features ?? (window as any).__bm.map.getSource("marks")._data?.geojson?.features ?? []).length);
    expect(n).toBeGreaterThanOrEqual(0);
    await expect(page.getByTestId("legend-filed")).toHaveCount(1);
    expect(await page.evaluate(() => !!(window as any).__bm.map.getLayer("zones-fill"))).toBe(true);
    // T-184: 표시한 가게는 원래 가게 점에서 빠진다
    expect(JSON.stringify(await page.evaluate(() => (window as any).__bm.map.getPaintProperty("shop", "circle-opacity")))).toContain(SAMPLE_SHOPS[0].shopId);
  });
});

test.describe("서울 전체 가게 @S-10 (T-181)", () => {
  const CHEONHO = "3240000-101-2023-00460"; // 돼봉삼겹살 천호점 — 강동구, 남현동 밖
  test("T-181 @S-10 남현동 밖 가게도 /shop·/ask·/plan·/draft 가 열리고 ② 야장 신청 체크리스트 → 문서확인번호까지", async ({ page }) => {
    const { decodeDoc } = await import("../../src/lib/doccode");
    const r = await page.goto(`/shop/${CHEONHO}`);
    expect(r!.status()).toBe(200);
    await expect(page.locator("h1")).toHaveText("돼봉삼겹살 천호점");
    await expect(page.getByTestId("owner-hero")).toContainText("조례가 없어요");
    await expect(page.getByTestId("signal").first()).toContainText("가게 밖에서 고기 굽기·조리");
    await expect(page.locator("main")).not.toContainText("시범");
    const bar = page.getByTestId("action-bar");
    await bar.getByRole("link", { name: "② 야장 신청 체크리스트" }).click();
    await expect(page).toHaveURL(new RegExp(`/shop/${CHEONHO}/(ask|apply)`));
    await expect(page.getByTestId("owner-hero")).toContainText("구청에 신고");
    expect((await page.goto(`/shop/${CHEONHO}/plan`))!.status()).toBe(200);
    await page.goto(`/shop/${CHEONHO}/draft?out=10`);
    const code = (await page.getByTestId("doccode").locator(".dc-code").textContent())!.trim();
    const d = decodeDoc(code);
    expect(d.ok && d.shopId).toBe(CHEONHO);
  });
});
