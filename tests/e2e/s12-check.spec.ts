// S-12 공무원 서류 확인 /check — 문서확인번호 → 신청 내용 + 점검표 칸마다 근거 (T-159 §8)
import { test, expect } from "@playwright/test";
import { encodeDoc } from "../../src/lib/doccode";

const MYEONGMUN = "3200000-101-2012-00235";
const CODE = encodeDoc({ shopId: MYEONGMUN, area: 12.5, issued: "2026-12-19" })!;

test.describe("서류 확인 @S-12", () => {
  test("T-159 @S-12 구청 화면 입력칸에 명문삼겹살 번호(소문자·하이픈 없이) → 신청 내용·❌⚠ 먼저·⬜ 따로·근거", async ({ page }) => {
    await page.goto("/gu");
    await page.getByLabel("문서확인번호", { exact: true }).fill(CODE.toLowerCase().replace(/-/g, ""));
    await page.getByRole("button", { name: "서류 확인" }).click();
    await expect(page).toHaveURL(new RegExp(`/check/${CODE}$`));
    await expect(page.getByTestId("check-ok")).toContainText(CODE);
    const app = page.getByTestId("check-app");
    await expect(app).toContainText("명문삼겹살");
    await expect(app.locator('[data-k="area"]')).toHaveText("12.5㎡ · 약 4평");
    await expect(app.locator('[data-k="issued"]')).toHaveText("2026-12-19");
    const first = page.getByTestId("check-first").locator("li[data-mark]");
    await expect(first.first()).toHaveAttribute("data-mark", "x");
    await expect(page.getByTestId("check-first")).toContainText("바깥 조리");
    await expect(page.getByTestId("check-first")).toContainText("식품위생법 시행규칙 별표 17");
    await expect(page.getByTestId("check-ask")).toContainText("담당자 확인 필요");
    await expect(page.locator("main")).toContainText("원본 고정은 다음 단계");
  });

  test("T-159 @S-12 잘못된 번호 — 확인 글자·글자 수·없는 글자 안내", async ({ page }) => {
    const core = CODE.replace(/^YJ-/, "").replace(/-/g, "");
    const last = core[11] === "0" ? "1" : "0";
    await page.goto(`/check/YJ-${core.slice(0, 11)}${last}`);
    await expect(page.getByTestId("check-error")).toContainText("확인 글자가 맞지 않아요");
    await page.goto("/check?code=YJ-1234");
    await expect(page.getByTestId("check-error")).toContainText("글자 수");
    await page.goto("/check/YJ-UUUU-1234-5678");
    await expect(page.getByTestId("check-error")).toContainText("쓰지 않는 글자");
  });
});
