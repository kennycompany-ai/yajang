// T-88 기획안에 맞춘 문구 — 상권 점검 화면·조례 → 규칙 변환 메뉴
import { test, expect } from "@playwright/test";

test.describe("기획안 정합 문구 @S-08", () => {
  test("T-88 @S-08 구청 화면 = 달빛야장 상권 점검(사당오락 예시), 시뮬레이터는 상생특구 시간 연장 검토 예시, 「단속」 없음", async ({ page }) => {
    await page.goto("/gu");
    await expect(page.locator("h1")).toHaveText("달빛야장 상권 점검 — 예시: 사당오락 (관악구 남현동)");
    await expect(page.getByRole("heading", { name: /영업 금지 시각 바꿔 보기/ })).toContainText("상생특구 옥외영업 시간 연장 검토 예시");
    await expect(page.locator("main")).not.toContainText("단속");
  });
  test("T-88 @S-08 상단 메뉴 = 「조례 → 규칙 변환(AI)」, 중구 초안 인용은 「원문에 있음」", async ({ page }) => {
    await page.goto("/gu");
    await expect(page.locator("nav.desk").getByRole("link", { name: "조례 → 규칙 변환(AI)" })).toHaveAttribute("href", "/gu/rules");
    await expect(page.getByText("다른 자치구 적용")).toHaveCount(0);
    await page.goto("/gu/rules");
    const draft = page.locator(".card").filter({ hasText: "② AI 추출 초안" });
    await expect(draft).toContainText("✓ 원문에 있음");
    await expect(draft).not.toContainText("원문에서 못 찾음");
  });
});
