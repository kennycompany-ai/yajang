// S-11 기본 보고서·체크 저장·구청 신고 전환 현황 (T-161, 5.4판 §3·§4)
import { test, expect } from "@playwright/test";
import { encodeDoc } from "../../src/lib/doccode";

const MYEONGMUN = "3200000-101-2012-00235"; // 명문삼겹살 — 23시 금지
const BOKDONI = "3200000-101-2005-00498"; // 복돈이부추삼겹살 사당본점 — 시간 제한 없음
const ALSSAM = "3200000-101-2001-11507"; // 알쌈생골뱅이

test.describe.configure({ mode: "serial" });

test.describe("기본 보고서 @S-11", () => {
  test("T-169 @S-11 /api/checkin 은 저장 없이 이동만 — yes_* → 가게 정보(?ans=), no → 가게, 잘못된 kind 400", async ({ request }) => {
    const go = async (form: Record<string, string>) =>
      (await request.post("/api/checkin", { form: { shopId: ALSSAM, ...form }, maxRedirects: 0 })).headers()["location"];
    expect(await go({ kind: "yes_unfiled" })).toBe(`/shop/${ALSSAM}/profile?from=ask&ans=yes_unfiled`);
    expect(await go({ kind: "yes_filed" })).toBe(`/shop/${ALSSAM}/profile?from=ask&ans=yes_filed`);
    expect(await go({ kind: "no" })).toBe(`/shop/${ALSSAM}?done=no`);
    const bad = await request.post("/api/checkin", { form: { shopId: ALSSAM, kind: "maybe" }, maxRedirects: 0 });
    expect(bad.status()).toBe(400);
  });

  test("T-161 @S-11 복돈이 처음 온 사람 = 「아직」 할 일 2가지 + 「신청서 초안 받기」 · 더 보기에서 「했어요」 → 스피커 (브라우저 기록)", async ({ page }) => {
    await page.goto(`/shop/${BOKDONI}/report`);
    await expect(page.locator('[data-store="ready"]')).toBeVisible();
    await expect(page.getByTestId("owner-hero")).toContainText("할 일이 2가지 남았어요");
    await expect(page.locator('[data-todo="road"]')).toContainText("길에 테이블 놓는 허가");
    await expect(page.locator('[data-todo="road"]')).toContainText("5일 걸려요");
    await expect(page.locator('[data-todo="area"]')).toContainText("7일 안에");
    await expect(page.locator('[data-todo="road"]').getByTestId("call")).toHaveAttribute("href", "tel:028796726");
    await expect(page.getByTestId("action-bar").getByRole("link", { name: "신청서 초안 받기" })).toHaveAttribute("href", `/shop/${BOKDONI}/draft`);
    await expect(page.getByTestId("profile-link")).toHaveText("가게 정보 알려 주기 (1분)");
    await page.getByTestId("more").locator("summary").first().click();
    await page.locator("#legal > summary").click();
    const d = page.locator("#legal");
    for (const w of ["처리 5일", "바꾼 날부터 7일 안", "9,300원 (전자 8,300원)", "1,000원", "공시지가 조회 뒤 채움"]) await expect(d).toContainText(w);
    await expect(d.getByRole("link", { name: "참고 도면 PDF" })).toHaveAttribute("href", `/shop/${BOKDONI}/plan`);

    await page.getByRole("button", { name: "바깥 신고 했어요" }).click();
    await expect(page.locator('[data-todo="speaker"]')).toContainText("밤 10시부터 스피커 끄기");
    await expect(page.locator('[data-todo="alert"]')).toContainText("조례 시간 제한 없음 — 알림 없음");
    await expect(page.getByTestId("action-bar").getByRole("link", { name: "참고 도면 받기" })).toBeVisible();
    await page.reload();
    await expect(page.locator('[data-todo="speaker"]')).toBeVisible(); // 새로고침해도 이 브라우저엔 남음
  });

  test("T-169 @S-11 명문삼겹살 — 야장 해요·아직이요 → 가게 정보(구이 → 바로 경고) → 할 일 → 신고 함 → 알림(영업일 맞춤) → 구청 전환 현황, 다른 브라우저엔 기록 없음", async ({ page, browser }) => {
    await page.goto(`/shop/${MYEONGMUN}/profile?from=ask&ans=yes_unfiled`);
    const form = page.locator('#profile[data-loaded="1"]');
    await expect(form).toBeVisible();
    for (const d of ["금", "토"]) await form.getByRole("button", { name: d, exact: true }).click();
    await form.getByRole("button", { name: "오후 5시" }).click();
    await form.getByRole("button", { name: "밤 12시" }).click();
    await form.getByRole("button", { name: "네, 써요" }).click();
    await form.getByLabel(/바깥 자리 넓이/).fill("12.5");
    await expect(page.getByTestId("grill-warn")).toHaveCount(0);
    await form.getByRole("button", { name: "구이" }).click();
    await expect(page.getByTestId("grill-warn")).toContainText("바깥에서 굽기는 안 돼요");
    await form.getByLabel("대표 메뉴 1").fill("삼겹살");
    await page.getByRole("button", { name: "저장하고 할 일 보기" }).click();

    await expect(page).toHaveURL(new RegExp(`/shop/${MYEONGMUN}/report$`));
    await expect(page.locator('[data-store="ready"][data-filed="no"]')).toBeVisible();
    await expect(page.locator('[data-todo="grill"]')).toContainText("안에서 구워 내가세요");
    await expect(page.getByTestId("action-bar").getByRole("link", { name: "신청서 초안 받기" })).toHaveAttribute("href", `/shop/${MYEONGMUN}/draft?out=12.5`);
    await expect(page.getByTestId("profile-link")).toHaveText("가게 정보 고치기");

    await page.getByTestId("more").locator("summary").first().click();
    await page.getByRole("button", { name: "바깥 신고 했어요" }).click();
    await expect(page.locator('[data-todo="speaker"]')).toContainText("앞집이 5.7m 거리예요");
    await expect(page.locator('[data-todo="alert"]')).toContainText("밤 11시부터 가게 밖 영업이 안 돼요");
    await expect(page.getByTestId("perm-hint")).toContainText("「허용」을 눌러 주세요");
    await page.getByTestId("action-bar").getByRole("button", { name: "밤 10시 30분 알림 받기" }).click();
    await expect(page.locator('[data-todo="alert"]')).toContainText("알림이 켜졌어요");
    await expect(page.getByTestId("next-alarm")).toContainText(/다음 알림: (오늘|금요일|토요일) 밤 10시 30분/);
    await expect(page.getByTestId("next-alarm")).toContainText("일요일은 쉬는 날이라 안 울려요");
    await page.getByTestId("action-bar").getByRole("button", { name: "지금 알림 보내 보기 (시연)" }).click();
    await expect(page.getByTestId("inpage-notice")).toContainText("30분 뒤(밤 11시)부터 가게 밖 영업이 안 돼요"); // 헤드리스 = 알림 권한 없음 → 화면 위 알림
    await page.locator("#minwon > summary").click();
    await expect(page.locator('[data-line="noise"]')).toHaveText("앞 주택 5.7m · 22시부터 45dB → 22시부터 스피커 끄기(권장)");

    await page.goto(`/gu?shop=${MYEONGMUN}`);
    await expect(page.locator('#conversion [data-k="converted"]')).toHaveText("1곳");
    await expect(page.locator("#conversion")).not.toContainText("시연용 예시");
    await expect(page.locator('[data-k="sel-answer"]')).toHaveText("야장 해요 · 신고 했어요");
    for (const u of [`/shop/${MYEONGMUN}/report`, "/gu"]) {
      await page.goto(u);
      await expect(page.locator("body")).not.toContainText("체크인");
      await expect(page.locator("body")).not.toContainText("영업 시작");
    }

    const other = await browser.newContext();
    const p2 = await other.newPage();
    await p2.goto("/gu");
    await expect(p2.locator('#conversion [data-k="converted"]')).toHaveText("0곳");
    await expect(p2.getByTestId("my-docs").locator("[data-empty]")).toBeVisible();
    await p2.goto(`/shop/${MYEONGMUN}/report`);
    await expect(p2.locator('[data-store="ready"][data-filed="no"]')).toBeVisible();
    await other.close();
  });

  test("T-169 @S-11 알림 허용된 휴대폰 — 「지금 알림 보내 보기」 = 진짜 휴대폰 알림", async ({ page, context }) => {
    await context.grantPermissions(["notifications"]);
    await page.goto(`/shop/${MYEONGMUN}/report`);
    await page.evaluate((id) => localStorage.setItem(`yj.v1.shop.${id}`, JSON.stringify({ yajang: "yes", filed: true, alarmOn: true })), MYEONGMUN);
    await page.reload();
    await page.getByTestId("action-bar").getByRole("button", { name: "지금 알림 보내 보기 (시연)" }).click();
    await expect(page.getByTestId("sent-os").or(page.getByTestId("inpage-notice"))).toBeVisible();
  });

  test("T-181 @S-11 서울 다른 구 가게(돼봉삼겹살 천호점·강동구) — 가게 정보 → 할 일(구청 확인·다산콜) → 신고 함 → 서류 확인 → 내 가게", async ({ page }) => {
    const CH = "3240000-101-2023-00460";
    await page.goto(`/shop/${CH}/profile?from=ask&ans=yes_unfiled`);
    await expect(page.getByTestId("owner-hero")).toContainText("돼봉삼겹살");
    const form = page.locator('#profile[data-loaded="1"]');
    await form.getByRole("button", { name: "금", exact: true }).click();
    await form.getByRole("button", { name: "구이" }).click();
    await expect(page.getByTestId("grill-warn")).toBeVisible();
    await page.getByRole("button", { name: "저장하고 할 일 보기" }).click();
    await expect(page).toHaveURL(new RegExp(`/shop/${CH}/report$`));
    await expect(page.locator('[data-store="ready"][data-filed="no"]')).toBeVisible();
    await expect(page.locator('[data-todo="road"]').getByTestId("call")).toHaveAttribute("href", "tel:120");
    await expect(page.locator('[data-todo="road"]')).toContainText("강동구에 물어보세요");
    await page.getByTestId("more").locator("summary").first().click();
    await page.locator("#legal > summary").click();
    await expect(page.getByTestId("legal-other")).toContainText("강동구에 확인하세요");
    await expect(page.locator("#legal")).not.toContainText("02-879");
    await page.locator("#layout > summary").click();
    await expect(page.getByTestId("front-other")).toContainText("⚠ 구청에 확인");
    await page.getByRole("button", { name: "바깥 신고 했어요" }).click();
    await expect(page.locator('[data-todo="alert"]')).toBeVisible();
    const code = encodeDoc({ shopId: CH, area: 10, issued: "2026-12-19" })!;
    await page.goto(`/check/${code}`);
    await expect(page.getByTestId("check-app")).toContainText("돼봉삼겹살");
    await page.goto("/mine");
    await expect(page.locator(`[data-shop="${CH}"]`)).toContainText("돼봉삼겹살");
  });

  test("T-175 @S-11 내 가게 — 처음엔 빈 목록 · 두 가게 등록하면 가게별 상태·다음 알림·이어 하기", async ({ page }) => {
    await page.goto("/mine");
    await expect(page.getByTestId("mine-empty")).toBeVisible();
    await expect(page.getByTestId("action-bar").getByRole("link", { name: "가게 추가" })).toHaveAttribute("href", "/");
    await page.evaluate(([a, b]) => {
      localStorage.setItem(`yj.v1.shop.${a}`, JSON.stringify({ yajang: "yes", filed: true, alarmOn: true, info: { openDays: ["월", "화", "수", "목", "금", "토", "일"], closeTime: "24:00" }, updatedAt: "2026-12-19T01:00:00Z" }));
      localStorage.setItem(`yj.v1.shop.${b}`, JSON.stringify({ yajang: "yes", filed: false, updatedAt: "2026-12-19T00:00:00Z" }));
    }, [MYEONGMUN, ALSSAM]);
    await page.reload();
    const m = page.locator(`[data-shop="${MYEONGMUN}"]`);
    await expect(m).toContainText("명문삼겹살");
    await expect(m).toContainText("바깥 신고 했어요");
    await expect(m.getByTestId("mine-alarm")).toContainText(/다음 알림: (오늘|.요일) 밤 10시 30분/);
    await expect(m.getByRole("link", { name: "이어 하기" })).toHaveAttribute("href", `/shop/${MYEONGMUN}/report`);
    await expect(page.locator(`[data-shop="${ALSSAM}"]`)).toContainText("아직 신고 안 했어요");
    await page.goto(`/shop/${MYEONGMUN}/report`);
    await expect(page.getByTestId("mine-link")).toHaveAttribute("href", "/mine");
  });

  test("T-169 @S-11 구청 「이 브라우저에서 만든 서류」 — 번호를 누르면 /check 근거", async ({ page }) => {
    const code = encodeDoc({ shopId: MYEONGMUN, area: 12.5, issued: "2026-12-19" })!;
    await page.goto("/gu");
    await page.evaluate((c) => localStorage.setItem("yj.v1.docs", JSON.stringify([{ code: c, shopId: "3200000-101-2012-00235", name: "명문삼겹살", area: 12.5, issued: "2026-12-19", createdAt: "" }])), code);
    await page.reload();
    await page.getByTestId("my-docs").getByRole("link", { name: code }).click();
    await expect(page).toHaveURL(new RegExp(`/check/${code}`));
    await expect(page.getByTestId("check-app")).toContainText("명문삼겹살");
    await expect(page.getByTestId("check-ok")).toContainText("이 번호에 담긴 가게·면적으로 공공데이터 근거를 보여 줍니다");
    await expect(page.locator("main")).not.toContainText("발급한 번호");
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

  test("T-161 @S-11 구청 — 맨 위 문서확인번호 입력 · 신고 전환 현황(이 브라우저 기록) · 시뮬레이터 없음", async ({ page }) => {
    await page.goto("/gu");
    await expect(page.getByRole("search", { name: "문서확인번호로 서류 확인" })).toBeVisible();
    await expect(page.locator("#conversion [data-k=\"converted\"]")).toHaveText("0곳");
    await expect(page.locator("main")).not.toContainText("시뮬레이터");
    await expect(page.locator("main")).not.toContainText("영업 금지 시각 바꿔 보기");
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

test("T-161 @S-11 구청 ?shop= — 그 가게 강조 · 판정 근거(용도지역 → 조례 제5조 제1호 → 금지 시간)", async ({ page }) => {
  await page.goto(`/gu?shop=${MYEONGMUN}`);
  const basis = page.locator("#basis");
  await expect(basis).toHaveAttribute("data-shop", MYEONGMUN);
  await expect(basis).toContainText("관악구 조례 제5조 제1호");
  await expect(basis).toContainText("밤 11시 ~ 아침 7시 옥외영업 금지");
  await expect(page.getByRole("link", { name: "명문삼겹살", exact: true })).toHaveAttribute("aria-current", "true");
  await page.goto(`/gu?shop=${ALSSAM}`);
  await expect(page.locator("#basis")).toContainText("이 조례의 시간 제한 없음");
});
