// S-01 가게 확인서(사장님) · 옆 가게 비교 · 보기 전환(손님·구청)
import { test, expect, type Page } from "@playwright/test";
import { INITIAL, PARTNER, onScreen, openDetail, openMap, pickBySearch, shopOf, waitIdle } from "./s01-helpers";

const panel = (page: Page) => page.locator("aside.bm-panel");
const role = (page: Page, r: string) => page.locator(".bm-role button", { hasText: r });

test.describe("확인서 @S-01", () => {
  test.beforeEach(async ({ page }) => { await openMap(page); });

  test.skip("REQ-D01 @S-01 (T159 §10 지도 안 보기 탭 삭제 — 구청은 /gu) 판정 줄(판정 색 점 + 판정 문장)·가게 이름·근거 줄을 보이고 금지 판정은 주홍색 줄이다", async ({ page }) => {
    await role(page, "구청").click(); // 판정 줄·도장은 구청 보기 (사장님 보기는 §7 결론 문장)
    const st = page.locator(".bm-status");
    await expect(st).toHaveText("조례상 밤 11시 ~ 아침 7시 바깥 영업 금지");
    await expect(st).toHaveClass(/\blimit\b/);
    expect(await st.locator("i").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(228, 87, 46)"); // limit23 #e4572e
    const seal = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--seal").trim());
    const limitColor = await st.evaluate((e) => getComputedStyle(e).color);
    const sealRgb = await page.evaluate((c) => { const d = document.createElement("i"); d.style.color = c; document.body.append(d); const v = getComputedStyle(d).color; d.remove(); return v; }, seal);
    expect(limitColor).toBe(sealRgb);
    await expect(page.locator(".bm-name")).toHaveText(INITIAL.n);
    await expect(page.locator(".bm-doc .bm-basis")).toContainText("조례 — 가게 자리 용도지역");
    // 금지가 아닌 판정은 주홍색이 아니다
    const free = shopOf("free");
    await pickBySearch(page, free.q, free.n);
    await expect(st).toHaveText("조례상 바깥 영업 시간 제한 없음");
    await expect(st).not.toHaveClass(/\blimit\b/);
    expect(await st.evaluate((e) => getComputedStyle(e).color)).not.toBe(sealRgb);
  });

  test.skip("REQ-D02 @S-01 (T159 §10 지도 안 보기 탭 삭제 — 구청은 /gu) 판정별 도장 — 금지 「조례상」, 재량 「재량」, 예고 「예고」, 미확인 「확인 필요」, 제한 없음·조례 없음은 없음", async ({ page }) => {
    await role(page, "구청").click(); // 판정 줄·도장은 구청 보기 (사장님 보기는 §7 결론 문장)
    test.setTimeout(240_000);
    await expect(page.locator(".bm-seal")).toHaveText("조례상"); // 21C치킨 = limit23
    for (const [st, want] of [["disc", "재량"], ["plan", "예고"], ["unknown", "확인 필요"], ["free", null], ["none", null]] as const) {
      const s = shopOf(st);
      await pickBySearch(page, s.q, s.n);
      if (want) await expect(page.locator(".bm-seal"), st).toHaveText(want);
      else await expect(page.locator(".bm-seal"), st).toHaveCount(0);
    }
  });

  test("REQ-D03 @S-01 소재지·지번·용도지역·조례 4줄 표를 보인다", async ({ page }) => {
    await openDetail(page);
    const t = panel(page).locator("table.bm-tbl");
    await expect(t).toHaveCount(1);
    await expect(t.locator("th")).toHaveText(["소재지", "지번", "용도지역", "조례"]);
    await expect(t.locator("tr").nth(0).locator("td")).toContainText("관악구 남부순환로272길 15");
    for (const td of await t.locator("td").all()) expect((await td.textContent())!.trim().length).toBeGreaterThan(0);
    await expect(t.locator("tr").nth(3).locator("td")).toContainText("관악구");
  });

  test("REQ-D04 @S-01 확인할 항목 표 ①조례 시간 ②영업장 면적 변경신고 ③바깥 자리 땅 주인 + 체크하면 취소선", async ({ page }) => {
    await openDetail(page);
    await expect(panel(page).getByRole("heading", { name: "바깥 자리 준비: 확인할 항목" })).toBeVisible();
    const rows = page.locator("table.bm-check tr");
    await expect(rows).toHaveCount(4); // S-02 REQ-D05 가 ④상권 협약 줄을 더함 (④ 내용은 s02-card.spec.ts)
    await expect(rows.nth(0)).toContainText("①조례 시간");
    await expect(rows.nth(0)).toContainText("밤 11시 ~ 아침 7시 바깥 영업 금지");
    await expect(rows.nth(1)).toContainText("②영업장 면적 변경신고");
    // T-89: 서식 내려받기·정부24 신청·구 안내·전화 버튼
    await expect(rows.nth(1).getByRole("link", { name: "신고서 서식 받기 HWP" })).toHaveAttribute("href", "/forms/byeolji41-food-change.hwp");
    await expect(rows.nth(1).getByRole("link", { name: "정부24에서 신청" })).toHaveAttribute("href", /CappBizCD=14600000022/);
    await expect(rows.nth(1).locator('a[href^="tel:"]')).toHaveAttribute("href", "tel:028797255");
    await expect(rows.nth(1)).toContainText("식품위생법 시행규칙 제43조");
    await expect(rows.nth(1)).toContainText(/인허가에 등록된 면적 [\d.]+㎡ \(참고\)/);
    await expect(rows.nth(2)).toContainText("③바깥 자리 땅 주인");
    await expect(rows.nth(2).locator("dt").first()).toContainText("가게 땅");
    await expect(rows.nth(2)).toContainText("앞 도로");
    await expect(rows.nth(2).getByRole("link", { name: "견본 토지 사용계약서 HWP" })).toHaveAttribute("href", /^\/forms\//);
    await expect(rows.nth(2).getByRole("link", { name: "도로점용허가 신청서 HWP" })).toHaveAttribute("href", "/forms/byeolji24-road-use.hwp");
    await expect(rows.nth(2).locator('a[href^="tel:"]')).toHaveAttribute("href", "tel:028796726");
    for (let i = 0; i < 3; i++) {
      const r = rows.nth(i), cb = r.locator("input[type=checkbox]"), label = r.locator(".k label > span");
      await expect(cb).not.toBeChecked();
      expect(await label.evaluate((e) => getComputedStyle(e).textDecorationLine)).not.toContain("line-through");
      await cb.click();
      await expect(r).toHaveClass(/\bdone\b/);
      expect(await label.evaluate((e) => getComputedStyle(e).textDecorationLine)).toContain("line-through");
    }
    await rows.nth(1).locator("input[type=checkbox]").click();
    await expect(rows.nth(1)).not.toHaveClass(/\bdone\b/);
  });

  test("REQ-D08 @S-01 확인서 끝에 「땅 구분은 확인의 출발점입니다 — …」 고지를 항상 보인다", async ({ page }) => {
    await openDetail(page);
    const text = "땅 구분은 확인의 출발점입니다 — 사용권한이나 점용허가를 증명하지 않습니다";
    const check = async () => {
      // §7 이후: 고지는 「더 보기」 안 끝 + 확인서 맨 아래 안심 한 줄
      await expect(panel(page).locator(".bm-detail .bm-disc")).toHaveCount(1);
      expect(await panel(page).locator(".bm-detail .bm-disc").textContent()).toContain(text);
      await expect(panel(page)).toContainText("참고용이에요. 최종 결정은 구청이 해요.");
    };
    await check();
    const s = shopOf("none");
    await pickBySearch(page, s.q, s.n);
    await check();
  });

  test("REQ-D09 @S-01 조문 상세가 있는 가게는 「조문 원문 보기」로 /shop/{id} 를 연다 (없는 가게는 링크 없음)", async ({ page }) => {
    await openDetail(page);
    const link = panel(page).getByRole("link", { name: "조문 원문 보기" });
    await expect(link).toHaveAttribute("href", `/shop/${INITIAL.id}`);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/shop/${INITIAL.id}$`));
    await expect(page.locator("h1")).toHaveText(INITIAL.n);
    await openMap(page);
    const s = shopOf("plan"); // 성동구 — 남현동 대조 가게 아님
    await pickBySearch(page, s.q, s.n);
    await expect(panel(page).getByRole("link", { name: "조문 원문 보기" })).toHaveCount(0);
  });
});

test.describe("옆 가게 비교 @S-01", () => {
  test.beforeEach(async ({ page }) => { await openMap(page); });

  test("REQ-E01 @S-01 비교 짝이 있으면 사장님·구청 보기에 「21m 옆 가게와 비교」 버튼과 거리선·「21m」·두 가게 이름을 보인다", async ({ page }) => {
    for (const r of ["사장님"]) { // 지도는 사장님 보기만 (T159 §10)
      await expect(page.locator(".bm-act button"), r).toHaveText("21m 옆 가게와 비교");
      await waitIdle(page);
      const m = await page.evaluate(async () => {
        const m = (window as any).__bm.map;
        const data = await m.getSource("cmpline").getData();
        return { t: data.features.map((f: any) => f.properties.t), line: m.queryRenderedFeatures({ layers: ["cmp-line"] }).length,
          label: m.queryRenderedFeatures({ layers: ["cmp-label"] }).length,
          names: [...new Set(m.queryRenderedFeatures({ layers: ["shop-sel-name"] }).map((f: any) => f.properties.id))].sort() };
      });
      expect(m.t, r).toEqual(["21m"]);
      expect(m.line, r).toBeGreaterThan(0);
      expect(m.label, r).toBeGreaterThan(0);
      expect(m.names, r).toEqual([INITIAL.id, PARTNER.id].sort());
    }
  });

  test("REQ-E02 @S-01 비교 버튼을 누르면 「21m 사이, 규칙이 다릅니다」 화면에 두 가게 판정·용도지역·조문 링크를 나란히 보이고 지도에 둘 다 들어온다", async ({ page }) => {
    await page.locator(".bm-act button").click();
    await expect(page.locator(".bm-cmp-h")).toHaveText("21m 사이, 규칙이 다릅니다");
    const cols = page.locator(".bm-cmp > div");
    await expect(cols).toHaveCount(2);
    await expect(cols.locator(".nm")).toHaveText([INITIAL.n, PARTNER.n]);
    await expect(cols.nth(0).locator(".hd")).toHaveText("조례상 밤 11시 ~ 아침 7시 바깥 영업 금지");
    await expect(cols.nth(1).locator(".hd")).toHaveText("조례상 바깥 영업 시간 제한 없음");
    await expect(cols.locator(".z")).toHaveText([/^용도지역 .+/, /^용도지역 .+/]);
    await expect(cols.nth(0).getByRole("link", { name: "조문 원문 보기" })).toHaveAttribute("href", `/shop/${INITIAL.id}`);
    await expect(cols.nth(1).getByRole("link", { name: "조문 원문 보기" })).toHaveAttribute("href", `/shop/${PARTNER.id}`);
    await waitIdle(page);
    const ids = await page.evaluate(() => [...new Set((window as any).__bm.map.queryRenderedFeatures({ layers: ["shop"] })
      .map((f: any) => f.properties.id))]);
    expect(ids).toEqual(expect.arrayContaining([INITIAL.id, PARTNER.id]));
    expect(await onScreen(page, INITIAL.lon, INITIAL.lat)).toBe(true);
  });

  test("REQ-E03 @S-01 「… 확인서로 돌아가기」를 누르면 원래 가게 확인서로 돌아간다", async ({ page }) => {
    await page.locator(".bm-act button").click();
    await expect(page.locator(".bm-cmp")).toBeVisible();
    await page.getByRole("button", { name: `${INITIAL.n} 확인서로 돌아가기` }).click();
    await expect(page.locator(".bm-cmp")).toHaveCount(0);
    await expect(page.locator(".bm-name")).toHaveText(INITIAL.n);
    await expect(page.locator(".bm-act button")).toHaveText("21m 옆 가게와 비교");
  });
});

test.describe("보기 전환 @S-01", () => {
  test.beforeEach(async ({ page }) => { await openMap(page); });

  test("REQ-F01 @S-01 (T159 §10) 지도 안 보기 탭 없음 — 역할 전환은 맨 위 「사장님 | 구청」 하나, 사장님이 켜져 있다", async ({ page }) => {
    await expect(page.locator(".bm-role")).toHaveCount(0);
    await expect(page.getByTestId("role-switch").getByRole("link", { name: "사장님" })).toHaveAttribute("aria-current", "page");
  });

  test.skip("REQ-F02 @S-01 (T159 §10 손님 보기 삭제) 손님 보기는 근거 없이 한 줄 판정, 도장·비교 버튼·확인할 항목·바탕 색 전환 없음, 소재지·업종 표", async ({ page }) => {
    await expect(page.locator(".bm-mode")).toBeVisible(); // 사장님 보기에는 있다
    await role(page, "손님").click();
    await expect(role(page, "손님")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(".bm-status")).toHaveText("조례상 밤 11시 ~ 아침 7시에는 바깥 자리 영업을 할 수 없는 곳");
    await expect(page.locator(".bm-doc .bm-basis")).toHaveText("바깥 자리를 실제로 운영하는지는 가게마다 다릅니다.");
    await expect(page.locator(".bm-seal")).toHaveCount(0);
    await expect(page.locator(".bm-act")).toHaveCount(0);
    await expect(page.locator("table.bm-check")).toHaveCount(0);
    await expect(page.locator(".bm-mode")).toHaveCount(0);
    await expect(panel(page).locator("table.bm-tbl th")).toHaveText(["소재지", "업종"]);
    await expect(panel(page).locator("table.bm-tbl td").nth(1)).toContainText("일반음식점");
  });

  test.skip("REQ-F03 @S-01 (T159 §10 지도 안 보기 탭 삭제 — 구청은 /gu) 구청 보기는 가게 땅 표(소재지·지번·소유·용도지역·인허가 면적)·맞닿은 도로 표·/gu 링크", async ({ page }) => {
    await role(page, "구청").click();
    await expect(page.getByRole("heading", { name: "가게 자리 땅" })).toBeVisible();
    const tbls = panel(page).locator("table.bm-tbl");
    await expect(tbls.nth(0).locator("th")).toHaveText(["소재지", "지번", "소유", "용도지역", "인허가 면적"]);
    await expect(tbls.nth(0).locator("tr").nth(4).locator("td")).toHaveText(/^[\d.]+㎡$/);
    await expect(page.getByRole("heading", { name: "맞닿은 도로" })).toBeVisible();
    expect(await tbls.nth(1).locator("tr").count()).toBeGreaterThan(0);
    await expect(panel(page).getByRole("link", { name: "구청 확인 화면" })).toHaveAttribute("href", "/gu");
    await expect(page.locator("table.bm-check")).toHaveCount(0);
  });
});
