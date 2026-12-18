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

  test("T-161 @S-11 복돈이 「아직」 → 요약 ① 「신고 2건 남음 → 신청서 초안」, 자세히 열면 합법 패키지 · 「했어요」 → 유지할 것", async ({ page }) => {
    await page.goto(`/shop/${BOKDONI}/report`);
    await page.getByRole("button", { name: "아직 안 했어요" }).click();
    await expect(page).toHaveURL(/done=yes_unfiled/);
    const legal = page.locator('[data-sum="legal"]');
    await expect(legal).toContainText("신고 2건 남음");
    await expect(legal.getByRole("link", { name: "신청서 초안" })).toHaveAttribute("href", `/shop/${BOKDONI}/draft`);
    await expect(page.locator('[data-sum="layout"]').getByRole("link", { name: "도면 PDF" })).toHaveAttribute("href", `/shop/${BOKDONI}/plan`);
    await expect(page.locator("#legal")).not.toHaveAttribute("open", "");
    await legal.getByRole("link", { name: "신고 2건 남음" }).click();
    const d = page.locator("#legal");
    await expect(d).toHaveAttribute("open", "");
    for (const w of ["처리 5일", "바꾼 날부터 7일 안", "9,300원 (전자 8,300원)", "1,000원", "공시지가 조회 뒤 채움"]) await expect(d).toContainText(w);

    await page.getByRole("button", { name: "바깥 신고 했어요" }).click();
    await expect(page).toHaveURL(/done=yes_filed/);
    await expect(page.locator('[data-sum="legal"]')).toContainText("신고 함 · 유지할 것 4가지");
    await expect(page.locator("#legal > summary")).toContainText("유지할 것");
    await expect(page.locator('[data-alert="none"]')).toHaveText("조례 시간 제한 없음 — 알림 없음");
  });

  test("T-161 @S-11 명문삼겹살 — 요약 ② 5.7m · 22:30 알림 · 자세히 민원 문장 · 체크인 후 보고서로 돌아옴", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}/report`);
    await expect(page.locator('[data-sum="minwon"]')).toHaveText(/앞 주택 5\.7m → 22시 스피커 끄기/);
    await expect(page.locator('[data-sum="ref"]')).toContainText("5/16 예시 · 41dB");
    await expect(page.locator('[data-alert="22:30"]')).toContainText("23:00부터 바깥 영업 금지");
    await page.getByRole("link", { name: "지금 보내 보기" }).click();
    await expect(page.getByRole("status")).toContainText("30분 뒤(23:00)");
    await page.locator('[data-sum="minwon"]').getByRole("link").click();
    await expect(page.locator('[data-line="noise"]')).toHaveText("앞 주택 5.7m · 22시부터 45dB → 22시부터 스피커 끄기(권장)");
    await page.getByRole("button", { name: "🏮 야장 시작" }).click();
    await expect(page).toHaveURL(new RegExp(`/shop/${MYEONGMUN}/report\\?done=start`));
    await expect(page.getByText("✓ 야장 시작을 기록했습니다.")).toBeVisible();
  });

  test("T-161 @S-11 휴대폰 390px 첫 화면에 상태·요약 4줄·체크인·알림이 스크롤 없이 들어온다 (시연 3곳)", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const id of [MYEONGMUN, ALSSAM, BOKDONI]) {
      await page.goto(`/shop/${id}/report`);
      for (const sel of ['[data-filed]', '[data-sum="legal"]', '[data-sum="minwon"]', '[data-sum="layout"]', '[data-sum="ref"]', "[data-alert]"]) {
        const b = await page.locator(sel).boundingBox();
        expect(b, `${id} ${sel}`).not.toBeNull();
        expect(b!.y + b!.height, `${id} ${sel}`).toBeLessThanOrEqual(844);
      }
      const ci = await page.getByRole("button", { name: "🧹 정리 완료" }).boundingBox();
      expect(ci!.y + ci!.height).toBeLessThanOrEqual(844);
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
  await page.locator("#today-q > summary").click();
  await page.locator("#today-q").getByRole("link", { name: "가게 앞 보도" }).click();
  await expect(page.locator('[data-qa="walk"]')).toContainText("도로점용허가");
  await page.locator("#paid > summary").click();
  await expect(page.locator("#paid")).toContainText("매출·손님 수 예측이 아닙니다");
});
