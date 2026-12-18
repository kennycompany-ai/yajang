// S-14 알림함·상세 보고서 (T-189)
import { test, expect } from "@playwright/test";

const M = "3200000-101-2012-00235";
const CH = "3240000-101-2023-00460";
const all = ["월", "화", "수", "목", "금", "토", "일"];

test("T-189 @S-14 알림함 — 처음엔 비어 있고, 영업하는 날 브리핑이 쌓이면 종에 안 읽은 수 · 상세 보고서로", async ({ page }) => {
  await page.goto("/inbox");
  await expect(page.getByTestId("inbox-empty")).toBeVisible();
  await page.evaluate(([m, ch, days]) => {
    localStorage.setItem(`yj.v1.shop.${m}`, JSON.stringify({ yajang: "yes", filed: true, alarmOn: true, name: "명문삼겹살", alert: "22:30", stop: "23:00", info: { openDays: days, openTime: "00:00", menuTypes: ["구이"] }, updatedAt: "2026-12-19T01:00:00Z" }));
    localStorage.setItem(`yj.v1.shop.${ch}`, JSON.stringify({ yajang: "yes", filed: false, name: "돼봉삼겹살 천호점", stop: null, alert: null, info: { openDays: days, openTime: "00:00" }, updatedAt: "2026-12-19T00:00:00Z" }));
  }, [M, CH, all] as const);
  await page.goto(`/shop/${M}/report`);
  await expect(page.getByTestId("inbox-unread")).toHaveText("2");
  await page.getByTestId("inbox-bell").click();
  await expect(page).toHaveURL(/\/inbox/);
  const cards = page.getByTestId("inbox-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({ hasText: "명문삼겹살" })).toContainText("바깥 영업 금지 밤 11시 · 밤 10시 30분에 정리 알림");
  await expect(cards.filter({ hasText: "천호점" })).toContainText("조례상 바깥 영업 금지 시각 없음");
  await expect(page.getByTestId("inbox-unread")).toHaveCount(0, { timeout: 5000 }); // 열면 읽음
  await cards.filter({ hasText: "명문삼겹살" }).getByTestId("daily-link").click();
  await expect(page).toHaveURL(new RegExp(`/shop/${M}/daily\\?d=`));
  const r = page.getByTestId("daily-report");
  await expect(r).toContainText("명문삼겹살");
  await expect(page.getByTestId("paid-badge")).toHaveText("유료 구독 · 매일 리포트");
  await expect(r.locator('[data-sec="close"]')).toContainText("밤 11시부터 바깥 영업 금지");
  await expect(r.locator('[data-sec="mine"]')).toContainText("바깥에서 굽기는 안 돼요");
  await expect(page.getByTestId("open-day")).toHaveText("영업하는 날");
  await expect(page.getByTestId("action-bar").getByRole("button", { name: "PDF 받기" })).toBeVisible();
  for (const w of ["매출", "시연용", "정확", "원)"]) await expect(r).not.toContainText(w);
});

test("T-189 @S-14 사당역 근처가 아닌 가게 — 인파·활기 칸은 「이 동네는 준비 중」", async ({ page }) => {
  await page.goto(`/shop/${CH}/daily`);
  await expect(page.getByTestId("daily-report")).toContainText("돼봉삼겹살");
  await expect(page.getByTestId("crowd-none")).toContainText("이 동네는 준비 중");
  await expect(page.locator('[data-sec="vital"]')).toContainText("이 동네는 준비 중");
});
