// S-11 기본 보고서·체크 저장·구청 신고 전환 현황 (T-161, 5.4판 §3·§4)
import { test, expect } from "@playwright/test";

const MYEONGMUN = "3200000-101-2012-00235"; // 명문삼겹살 — 23시 금지
const BOKDONI = "3200000-101-2005-00498"; // 복돈이부추삼겹살 사당본점 — 시간 제한 없음
const ALSSAM = "3200000-101-2001-11507"; // 알쌈생골뱅이

test.describe.configure({ mode: "serial" });

test.describe("기본 보고서 @S-11", () => {
  test("T-161 @S-11 체크 kind 5종 이동 — yes_* → 보고서, no → 가게, start+back=report → 보고서", async ({ request }) => {
    const go = async (form: Record<string, string>) =>
      (await request.post("/api/checkin", { form: { shopId: ALSSAM, ...form }, maxRedirects: 0 })).headers()["location"];
    expect(await go({ kind: "yes_unfiled" })).toBe(`/shop/${ALSSAM}/report?done=yes_unfiled`);
    expect(await go({ kind: "yes_filed" })).toBe(`/shop/${ALSSAM}/report?done=yes_filed`);
    expect(await go({ kind: "no" })).toBe(`/shop/${ALSSAM}?done=no`);
    expect(await go({ kind: "start", back: "report" })).toBe(`/shop/${ALSSAM}/report?done=start#checkin`);
    expect(await go({ kind: "end" })).toBe(`/shop/${ALSSAM}?done=end`);
    const bad = await request.post("/api/checkin", { form: { shopId: ALSSAM, kind: "maybe" }, maxRedirects: 0 });
    expect(bad.status()).toBe(400);
  });

  test("T-161 @S-11 복돈이 「아직」 → 할 일 2가지(길에 테이블 놓는 허가 5일·가게 넓이 바뀐 신고 7일 안에) + 아래 「신청서 초안 받기」 · 「했어요」 → 스피커", async ({ page }) => {
    await page.goto(`/shop/${BOKDONI}/report`);
    await page.getByTestId("more").locator("summary").first().click();
    await page.getByRole("button", { name: "아직 안 했어요" }).click();
    await expect(page).toHaveURL(/done=yes_unfiled/);
    await expect(page.getByTestId("owner-hero")).toContainText("할 일이 2가지 남았어요");
    await expect(page.locator('[data-todo="road"]')).toContainText("길에 테이블 놓는 허가");
    await expect(page.locator('[data-todo="road"]')).toContainText("5일 걸려요");
    await expect(page.locator('[data-todo="area"]')).toContainText("7일 안에");
    await expect(page.locator('[data-todo="road"]').getByTestId("call")).toHaveAttribute("href", "tel:028796726");
    await expect(page.getByTestId("action-bar").getByRole("link", { name: "신청서 초안 받기" })).toHaveAttribute("href", `/shop/${BOKDONI}/draft`);
    // 자세히 — 합법 패키지 표
    await page.getByTestId("more").locator("summary").first().click();
    await page.locator("#legal > summary").click();
    const d = page.locator("#legal");
    for (const w of ["처리 5일", "바꾼 날부터 7일 안", "9,300원 (전자 8,300원)", "1,000원", "공시지가 조회 뒤 채움"]) await expect(d).toContainText(w);
    await expect(d.getByRole("link", { name: "참고 도면 PDF" })).toHaveAttribute("href", `/shop/${BOKDONI}/plan`);

    await page.getByRole("button", { name: "바깥 신고 했어요" }).click();
    await expect(page).toHaveURL(/done=yes_filed/);
    await expect(page.locator('[data-todo="speaker"]')).toContainText("밤 10시부터 스피커 끄기");
    await expect(page.locator('[data-todo="alert"]')).toHaveCount(0); // 시간 제한 없는 자리
    await expect(page.getByTestId("action-bar").getByRole("button", { name: "오늘 영업 시작" })).toBeVisible();
  });

  test("T-161 @S-11 명문삼겹살 신고 함 — 앞집 5.7m · 밤 10시 30분 알림 · 영업 시작 → 영업 중 → 정리 끝났어요", async ({ page, request }) => {
    await request.post("/api/checkin", { form: { shopId: MYEONGMUN, kind: "yes_filed" }, maxRedirects: 0 });
    await request.post("/api/checkin", { form: { shopId: MYEONGMUN, kind: "end" }, maxRedirects: 0 });
    await page.goto(`/shop/${MYEONGMUN}/report`);
    await expect(page.locator('[data-todo="speaker"]')).toContainText("앞집이 5.7m 거리예요");
    await expect(page.locator('[data-todo="alert"]')).toContainText("밤 10시 30분에 알려 드릴게요");
    await expect(page.locator('[data-todo="alert"]')).toContainText("밤 11시부터 가게 밖 영업이 안 돼요");
    await page.getByRole("link", { name: "지금 알림 받아 보기" }).click();
    await expect(page.getByRole("status")).toContainText("30분 뒤(밤 11시)");
    await page.getByTestId("more").locator("summary").first().click();
    await page.locator("#minwon > summary").click();
    await expect(page.locator('[data-line="noise"]')).toHaveText("앞 주택 5.7m · 22시부터 45dB → 22시부터 스피커 끄기(권장)");
    await page.getByRole("button", { name: "오늘 영업 시작" }).click();
    await expect(page).toHaveURL(new RegExp(`/shop/${MYEONGMUN}/report\\?done=start`));
    await expect(page.getByTestId("owner-hero")).toContainText("영업 중");
    await expect(page.getByTestId("owner-hero")).toContainText("밤 10시 30분에 정리 알림을 드려요");
    await page.getByRole("button", { name: "정리 끝났어요" }).click();
    await expect(page.getByTestId("action-bar").getByRole("button", { name: "오늘 영업 시작" })).toBeVisible();
  });

  test("T-161 @S-11 휴대폰 390px 첫 화면 — 단계·결론·할 일 카드·아래 버튼이 스크롤 없이, 결론 28px·버튼 56px (시연 3곳)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const id of [MYEONGMUN, ALSSAM, BOKDONI]) {
      await page.goto(`/shop/${id}/report`);
      for (const sel of ['[data-testid="stepbar"]', '[data-testid="owner-hero"]', "[data-todo]", '[data-testid="action-bar"]']) {
        const loc = page.locator(sel).last();
        const b = await loc.boundingBox();
        expect(b, `${id} ${sel}`).not.toBeNull();
        expect(b!.y + b!.height, `${id} ${sel}`).toBeLessThanOrEqual(844);
      }
      const fs = await page.getByTestId("owner-hero").locator("p").last().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      expect(fs).toBeGreaterThanOrEqual(28);
      const bh = (await page.getByTestId("action-bar").locator("a,button").first().boundingBox())!.height;
      expect(bh).toBeGreaterThanOrEqual(56);
    }
  });

  test("T-161 @S-11 구청 — 신고 전환 현황(5곳 미만 비공개) · 문서확인번호 「계획」 카드(입력칸 없음)", async ({ page }) => {
    await page.goto("/gu");
    const conv = page.locator("#conversion");
    await expect(conv).toBeVisible();
    await expect(conv.locator('[data-k="converted"]')).toContainText(/곳/);
    const card = page.locator("#doc-check");
    await expect(card).toContainText("계획 · 다음 단계");
    expect(await card.locator("input, form").count()).toBe(0);
    await expect(page.locator("main")).toContainText("야장 해요 · 바깥 신고 했어요");
  });
});

test("T-161 @S-11 오늘의 질문 1칸 · 유료 잠긴 칸", async ({ page }) => {
  await page.goto(`/shop/${MYEONGMUN}/report`);
  await page.getByTestId("more").locator("summary").first().click();
  await page.locator("#today-q > summary").click();
  await page.locator("#today-q").getByRole("link", { name: "가게 앞 보도" }).click();
  await expect(page.locator('[data-qa="walk"]')).toContainText("도로점용허가");
  await page.locator("#paid > summary").click();
  await expect(page.locator("#paid")).toContainText("매출·손님 수 예측이 아닙니다");
});

test("T-161 @S-11 구청 ?shop= — 그 가게 강조 · 판정 근거(용도지역 → 조례 제5조 제1호 → 금지 시간) · 시뮬레이터 79곳", async ({ page }) => {
  await page.goto(`/gu?shop=${MYEONGMUN}`);
  const basis = page.locator("#basis");
  await expect(basis).toHaveAttribute("data-shop", MYEONGMUN);
  await expect(basis).toContainText("관악구 조례 제5조 제1호");
  await expect(basis).toContainText("밤 11시 ~ 아침 7시 옥외영업 금지");
  await expect(page.getByRole("link", { name: "명문삼겹살", exact: true })).toHaveAttribute("aria-current", "true");
  await page.getByRole("link", { name: "밤 12시로 바꿔 보기" }).click();
  await expect(page.locator('[data-k="sim"]')).toContainText(/남현동 \d+곳이 1시간 더 영업할 수 있게 됩니다/);
  await page.goto(`/gu?shop=${ALSSAM}`);
  await expect(page.locator("#basis")).toContainText("이 조례의 시간 제한 없음");
});
