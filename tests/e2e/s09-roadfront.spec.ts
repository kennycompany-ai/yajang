// T-143 가게 화면 「가게 앞 바깥 자리」 — 도시계획 도로 도형으로 가게 앞 폭·비워 둘 띠·예시 배치 (기획 T-141·T-142)
import { test, expect } from "@playwright/test";

const MYEONGMUN = "3200000-101-2012-00235"; // 명문삼겹살 — 가게 앞 6.7m
const BOKDON = "3200000-101-2005-00498"; // 복돈이부추삼겹살 — 4.2m, 평소엔 펼 공간 없음
const SHOT = process.env.T143_SHOT; // 캡처 폴더 (있을 때만)

test.describe("가게 앞 바깥 자리 @S-09", () => {
  test("T-143 @S-09 명문삼겹살 — 폭 6.7m, 예시 테이블, 고지·출처, 입력 바꾸면 다시 계산", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}`);
    await page.getByTestId("front-more").locator("summary").click();
    const card = page.locator("#front");
    await expect(card.getByRole("heading", { name: "가게 앞 바깥 자리" })).toBeVisible();
    await expect(card).toContainText("약 6.7m");
    await expect(card).toContainText("도시계획 도로 기준");
    await expect(card.getByTestId("rf-none")).toHaveCount(0);
    await expect(card.getByTestId("rf-table")).toHaveCount(2);
    await expect(card.getByTestId("rf-notice")).toContainText("예시 배치 — 허가 범위 아님. 영업장 면적 변경신고·도로점용 허가 범위가 기준입니다.");
    await expect(card).toContainText("도시계획시설(도로)");
    await expect(card).toContainText("옥외영업장 도로점용 가이드라인(행정예고안)");
    if (SHOT) await card.screenshot({ path: `${SHOT}/T143-명문삼겹살.png` });

    await card.locator('select[name="rf_share"]').selectOption("no");
    await card.getByRole("button", { name: "다시 계산" }).click();
    await expect(page).toHaveURL(/rf_share=no/);
    await expect(page.locator("#front")).toContainText("2.7m");
    expect(await page.locator("#front").getByTestId("rf-table").count()).toBeGreaterThan(2);
    if (SHOT) await page.locator("#front").screenshot({ path: `${SHOT}/T143-명문삼겹살-맞은편없음.png` });
  });

  test("T-143 @S-09 복돈이부추삼겹살 — 4.2m, 평소엔 펼 공간 없음", async ({ page }) => {
    await page.goto(`/shop/${BOKDON}`);
    await page.getByTestId("front-more").locator("summary").click();
    const card = page.locator("#front");
    await expect(card).toContainText("약 4.2m");
    await expect(card.getByTestId("rf-none")).toContainText("평소엔 펼 공간 없음 — 차량통제 행사·구청 예외일 때만, 구청 확인");
    await expect(card.getByTestId("rf-table")).toHaveCount(0);
    await expect(card.getByTestId("rf-notice")).toBeVisible();
    if (SHOT) await card.screenshot({ path: `${SHOT}/T143-복돈이부추삼겹살.png` });
  });

  test("T-143 @S-09 출처 ? — 펼치면 데이터명·원본 링크", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}`);
    await page.getByTestId("front-more").locator("summary").click();
    const q = page.locator('#front .src-q[data-src="upis_road"]');
    await q.getByRole("button", { name: "출처 보기" }).click();
    await expect(q.getByRole("tooltip")).toBeVisible();
    await expect(q).toContainText("UPIS_C_UQ151");
    await expect(q.getByRole("link", { name: "원본" })).toHaveAttribute("href", /OA-21134/);
  });
});
