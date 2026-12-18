// T-160 5.4판 사장님 쪽 — 사전 점검표(W1) · 「야장 해요」 체크(W2) · 문구·메뉴(W4) · 참고 도면(W3)
import { test, expect } from "@playwright/test";

const MYEONGMUN = "3200000-101-2012-00235";
const ALSSAM = "3200000-101-2001-11507";
const BOKDON = "3200000-101-2005-00498";
const DISC = "사전 점검 참고용입니다. 최종 판단은 구청이 합니다.";

test.describe("사전 점검표·야장 체크 @S-10", () => {
  test("T-160 @S-10 명문삼겹살 점검표 — 바깥 조리 ❌ · 23~07시 ❌ · 도로 점용허가 ⚠ · 고지 · 출처 ?", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}`);
    const ck = page.getByTestId("checklist");
    await expect(ck.locator("tr.ck-x")).toHaveCount(2);
    await expect(ck.locator("tr.ck-x").nth(0)).toContainText("바깥 조리");
    await expect(ck.locator("tr.ck-x").nth(1)).toContainText("23~07시 불가");
    await expect(ck.locator("tr.ck-warn", { hasText: "도로점용허가 필요" })).toHaveCount(1);
    await expect(ck).toContainText(DISC);
    await expect(ck.locator("tr.ck-x .src-q").first()).toHaveAttribute("data-src", "rule_annex17");
  });

  test("T-160 @S-10 알쌈·복돈이 점검표 — 시간 ✔, 전면공지·남는 폭 ⚠", async ({ page }) => {
    await page.goto(`/shop/${ALSSAM}`);
    let ck = page.getByTestId("checklist");
    await expect(ck.locator("tr.ck-ok", { hasText: "준주거지역" })).toHaveCount(1);
    await expect(ck.locator("tr.ck-warn", { hasText: "제1종지구단위계획구역" })).toHaveCount(1);
    await page.goto(`/shop/${BOKDON}`);
    ck = page.getByTestId("checklist");
    await expect(ck.locator("tr.ck-warn", { hasText: "0.2m" })).toHaveCount(1);
    await expect(ck.locator("tr.ck-x")).toHaveCount(1);
  });

  test("T-160 @S-10 「야장 해요」 버튼 3개 = /api/checkin form, kind 3종", async ({ page }) => {
    await page.goto(`/shop/${BOKDON}`);
    const f = page.locator("main").getByTestId("yajang-ask");
    await expect(f).toHaveAttribute("action", "/api/checkin");
    await expect(f).toHaveAttribute("method", "post");
    await expect(f.locator('input[name="shopId"]')).toHaveValue(BOKDON);
    await expect(f.locator('button[name="kind"]')).toHaveText(["야장 해요 · 바깥 신고 했어요", "야장 해요 · 아직 안 했어요", "야장 안 해요"]);
    for (const [i, v] of ["yes_filed", "yes_unfiled", "no"].entries()) await expect(f.locator('button[name="kind"]').nth(i)).toHaveAttribute("value", v);
    await expect(page.getByRole("link", { name: "가게 앞 참고 도면 (PDF로 저장)", exact: true })).toHaveAttribute("href", `/shop/${BOKDON}/plan`);
  });

  test("T-160 @S-10 다른 가게는 조례 시간·바깥 조리만 판정, 「준비 중」 안내", async ({ page }) => {
    await page.goto(`/shop/3200000-101-2017-00387`);
    const ck = page.getByTestId("checklist");
    await expect(ck).toContainText("바깥 조리");
    await expect(ck).toContainText("자동 판정 준비 중");
    await expect(ck).toContainText(DISC);
  });

  test("T-160 @S-10 메뉴 = 사장님·자치구·시, 조례 시각 앞 「오늘」 없음", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}`);
    const nav = page.locator("nav.desk");
    await expect(nav.getByRole("link", { name: "사장님" })).toHaveAttribute("href", "/");
    await expect(nav.getByRole("link", { name: "자치구" })).toHaveAttribute("href", "/gu");
    await expect(nav.getByRole("link", { name: "시", exact: true })).toHaveAttribute("href", "/gu?sim=1");
    await expect(page.locator("main")).not.toContainText("오늘 야장 운영");
  });
});

test.describe("가게 앞 참고 도면 @S-10", () => {
  test("T-160 @S-10 명문삼겹살 도면 — 「실측 후 확인 필요」·치수선·점용 면적·사진 안내·인쇄 버튼, QR 없음", async ({ page }) => {
    await page.goto(`/shop/${MYEONGMUN}/plan`);
    await expect(page.getByTestId("plan-stamp")).toHaveText("실측 후 확인 필요");
    const svg = page.getByTestId("plan-svg");
    await expect(svg.getByTestId("dim-W")).toContainText("도로 폭 약 6.7m");
    await expect(svg.getByTestId("dim-L")).toContainText("가게 앞 길이 6m");
    await expect(svg.getByTestId("plan-area")).toHaveCount(1);
    await expect(page.locator("main")).toContainText("가게 정면·왼쪽·오른쪽 사진을 찍어 바깥 자리 위치를 표시해 함께 내세요.");
    await expect(page.getByRole("button", { name: "인쇄 · PDF로 저장" })).toBeVisible();
    await expect(page.locator("main")).not.toContainText("문서확인번호");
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
