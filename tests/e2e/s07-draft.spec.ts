// T-87 내 가게 신고서 초안 /shop/[id]/draft — 별지 제41호 모양, 앱이 아는 값만 채움
import { test, expect } from "@playwright/test";
import { openMap } from "./s01-helpers";

const CHICKEN = "3200000-101-2017-00387"; // 21C치킨 (관악구 남현동, 대표 가게)
const GANGNAM = "3220000-101-2013-00158"; // 세로수맥주창고 (강남구 — 남현동 밖 서울 가게)

test.describe("신고서 초안 @S-07", () => {
  test("T-87 @S-07 대표 가게 — 상호·업태·소재지·면적을 채우고 성명·신고번호는 빈칸, 초안 표시", async ({ page }) => {
    const r = await page.goto(`/shop/${CHICKEN}/draft?fa=24&out=12`);
    expect(r!.status()).toBe(200);
    await expect(page).toHaveTitle("신고서 초안 — 야장 길잡이");
    const sheet = page.getByRole("article", { name: "식품 영업신고사항 변경신고서 초안" });
    await expect(sheet.getByRole("note")).toHaveText("초안 — 제출 전 본인 확인");
    await expect(sheet.getByText("식품 영업신고사항 변경신고서", { exact: true })).toBeVisible();
    await expect(sheet.locator('[data-f="상호"]')).toHaveText("21C치킨");
    await expect(sheet.locator('[data-f="업태"]')).toHaveText("일반음식점");
    await expect(sheet.locator('[data-f="소재지"]')).toHaveText("서울특별시 관악구 남부순환로272길 15, 1층");
    await expect(sheet.locator('[data-f="변경전"]')).toContainText("건물 내부 장소 [ 24 ㎡]");
    await expect(sheet.locator('[data-f="변경후"]')).toContainText("건물 외부 장소 [ 12 ㎡]");
    await expect(sheet.locator('[data-f="사유"]')).toContainText("(12㎡)");
    await expect(sheet.locator('[data-f="귀하"]')).toHaveText("서울특별시 관악구청장");
    await expect(sheet.locator('[data-f="성명"]')).toHaveText("성명"); // 칸 이름만, 값 없음
    await expect(page.getByRole("button", { name: "인쇄 · PDF로 저장" })).toBeVisible();
  });

  test("T-87 @S-07 남현동 밖 서울 가게도 열리고, 바깥 면적을 넣으면 초안에 반영", async ({ page }) => {
    const r = await page.goto(`/shop/${GANGNAM}/draft`);
    expect(r!.status()).toBe(200);
    const sheet = page.getByRole("article", { name: "식품 영업신고사항 변경신고서 초안" });
    await expect(sheet.locator('[data-f="상호"]')).toHaveText("세로수맥주창고");
    await expect(sheet.locator('[data-f="귀하"]')).toHaveText("서울특별시 강남구청장");
    await expect(sheet.locator('[data-f="변경후"]')).toContainText("건물 외부 장소 [ ㎡]");
    await page.getByLabel("바깥 자리 면적").fill("7.5");
    await page.getByRole("button", { name: "초안에 넣기" }).click();
    await expect(page).toHaveURL(/out=7\.5/);
    await expect(sheet.locator('[data-f="변경후"]')).toContainText("건물 외부 장소 [ 7.5 ㎡]");
  });

  test("T-87 @S-07 잘못된 면적은 안내만, 없는 가게는 404", async ({ page }) => {
    await page.goto(`/shop/${CHICKEN}/draft?out=abc`);
    await expect(page.getByText("0보다 크고 999 이하인 숫자(㎡)를 넣어 주세요")).toBeVisible();
    await expect(page.locator('[data-f="변경후"]')).toContainText("건물 외부 장소 [ ㎡]");
    const r = await page.goto("/shop/nope-0000/draft");
    expect(r!.status()).toBe(404);
  });
  test("T-87 @S-07 지도 확인서 ② 줄 버튼 — 입력한 바깥 면적을 들고 초안으로", async ({ page }) => {
    await openMap(page); // 시작 가게 없음(T-180) — 검색으로 21C치킨
    await page.locator('[data-testid="bm-detail"] summary').first().click(); // §7 이후 ②줄은 「더 보기」 안
    const link = page.getByRole("link", { name: "내 가게 신고서 초안" });
    await expect(link).toHaveAttribute("href", new RegExp(`/shop/${CHICKEN}/draft\\?fa=24`));
    await page.getByLabel("바깥 자리 면적").fill("12");
    await expect(link).toHaveAttribute("href", /out=12/);
    await link.click();
    await expect(page.locator('[data-f="상호"]')).toHaveText("21C치킨");
    await expect(page.locator('[data-f="변경후"]')).toContainText("건물 외부 장소 [ 12 ㎡]");
  });
});
