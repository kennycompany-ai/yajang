// 오늘 밤 예측 리포트 — 가게·날짜별 한 장 (T-189 고급형 → T-192 예측만). 지금 값(현재 혼잡·지금 활기·관측 미세먼지)은 골목 레이더(/shop/{id}/live). 양식 기준 = 본선/기획/T150-영업보고서_샘플.md (B) · 활기 공식 = T136.
// 구성: 머리 띠 / 오늘 밤 한눈에(날씨 예보·인파 예측 최고 단계·골목 밤 비중 + 정리 시각) / 타임라인 17~24시 / 동네 인파 12시간 예측 / 골목 밤 장사 시간대 / 내 가게 체크 / 출처 / 레이더 · PDF 받기.
// 데이터: 기상청 단기예보(서울 전체) · 구별 조례(서울 전체) · citydata 주요 121곳 중 가게에서 가장 가까운 곳(1.5km 넘으면 「준비 중」)
//         · 상권분석서비스 최근 분기 외식 시간대 비중 · 브라우저 기록. 데이터가 없는 칸은 차트를 그리지 않고 「준비 중」.
// 쓰지 않는 것: 매출 금액·손님 수 예측 숫자, 가격, 광고 문구. (시간대 비중 %와 서울시 인구 예측 범위는 공공 통계라 씀)
// 바깥 쾌적(체감 단계)은 공식이 레포에 없어 넣지 않는다.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Src from "@/components/Src";
import { crowdOf, distText, NIGHT_MEDIAN } from "@/lib/crowd";
import { kstDate } from "@/lib/doccode";
import { tonightWeather, WEATHER_RULE } from "@/lib/kma";
import { korTime } from "@/lib/profile";
import { alertOf } from "@/lib/report";
import { getShopAny, verdictAny } from "@/lib/shops";
import Link from "next/link";
import { CrowdBars, NightCompare, NightTimeline, SlotBars, StepMeter } from "./charts";
import { DailyDay, DailyMine, PdfButton } from "./DailyClient";
import s from "./daily.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "상세 보고서 — 야장 길잡이", robots: { index: false } };

const DOW = "일월화수목금토";
const man = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만` : n.toLocaleString("ko-KR"));
const WX_STEPS = [{ label: "권하지 않음", tone: "bad" }, { label: "보통", tone: "mid" }, { label: "좋음", tone: "good" }];
const CROWD_STEPS = [{ label: "여유", tone: "l1" }, { label: "보통", tone: "l2" }, { label: "약간 붐빔", tone: "l3" }, { label: "붐빔", tone: "l4" }];
const NIGHT_STEPS = [{ label: "중앙값 아래", tone: "v1" }, { label: "비슷", tone: "v2" }, { label: "높음", tone: "v3" }];
const LV = ["여유", "보통", "약간 붐빔", "붐빔"];

export default async function DailyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ d?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const shop = await getShopAny(decodeURIComponent(id));
  if (!shop) notFound();
  const today = kstDate();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.d ?? "") ? sp.d! : today;
  const dt = new Date(`${date}T12:00:00+09:00`);
  const dateLabel = `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일(${DOW[dt.getUTCDay()]})`;
  const no = `YJR-${date.replace(/-/g, "")}-${shop.id.slice(-5)}`;
  const base = `/shop/${encodeURIComponent(shop.id)}`;
  const [wx, cr] = await Promise.all([tonightWeather(shop.lat, shop.lon), crowdOf(shop.lat, shop.lon)]);
  const al = alertOf(shop);
  const vd = verdictAny(shop);
  const noLimit = shop.st === "free" || shop.seoulSt === "none";
  const past = date !== today;
  const file = `야장길잡이_${shop.name.replace(/[\\/:*?"<>|\s]+/g, "")}_${date}`;
  const wxOn = wx ? ["권하지 않음", "보통", "좋음"].indexOf(wx.level) : -1;
  // 인파 예측 — 앞으로 12시간 중 단계가 가장 높은(같으면 인원이 많은) 시각
  const peak = cr?.fcst.length ? cr.fcst.reduce((a, f) => (LV.indexOf(f.lvl) > LV.indexOf(a.lvl) || (f.lvl === a.lvl && f.max > a.max) ? f : a)) : null;
  const crOn = peak ? LV.indexOf(peak.lvl) : -1;
  // 골목 밤 비중 — 서울 중앙값 대비 (±10% 안 = 비슷)
  const st = cr?.street.k != null ? cr.street : null;
  const ntOn = st ? (st.night >= NIGHT_MEDIAN * 1.1 ? 2 : st.night <= NIGHT_MEDIAN * 0.9 ? 0 : 1) : -1;
  const near = cr ? `${cr.place} 근처 · ${distText(cr.m)}` : null;

  return (
    <main className={`wrap ${s.page}`}>
      <article className={s.doc} data-testid="daily-report">
        <header className={s.head}>
          <div className={s.band}>
            <span>야장 길잡이 · 사장님 보고서</span>
            <span className={s.badge} data-testid="paid-badge">유료 · 매일 예측 리포트</span>
          </div>
          <h1 className={s.title}>{shop.name}</h1>
          <p className={s.addr}>{shop.addr}</p>
          <dl className={s.meta}>
            <div><dt>날짜</dt><dd>{dateLabel}</dd></div>
            <div><dt>오늘</dt><dd><DailyDay shopId={shop.id} date={date} /></dd></div>
            <div className={s.noRow}><dt>보고서 번호</dt><dd className={s.no}>{no}</dd></div>
          </dl>
          {past && <p className={s.note} role="note">지난 날짜 보고서예요. 날씨·인파는 지금 값으로 다시 보여 드려요.</p>}
        </header>

        {/* ── 오늘 밤 한눈에 ── */}
        <section className={s.sec} data-sec="glance">
          <h2 className={s.h2}>오늘 밤 한눈에</h2>
          <div className={s.cards}>
            <div className={s.card} data-card="weather">
              <p className={s.cardT}>바깥 날씨</p>
              {wx ? (
                <>
                  <p className={s.cardW} data-tone={WX_STEPS[wxOn]?.tone}>{wx.level === "권하지 않음" ? "권하지 않음" : `바깥 자리 ${wx.level}`}</p>
                  <StepMeter steps={WX_STEPS} on={wxOn} name="바깥 날씨" />
                  <p className={s.cardS}>{wx.reason}</p>
                </>
              ) : <p className={s.cardNone}>준비 중</p>}
            </div>
            <div className={s.card} data-card="crowd">
              <p className={s.cardT}>동네 인파 예측</p>
              {peak ? (
                <>
                  <p className={s.cardW} data-tone={CROWD_STEPS[crOn]?.tone}>최고 「{peak.lvl}」</p>
                  <StepMeter steps={CROWD_STEPS} on={crOn} name="동네 인파 예측 최고 단계" />
                  <p className={s.cardS}>{Number(peak.t)}시 가장 붐빔 · {near}</p>
                </>
              ) : <p className={s.cardNone}>{cr ? "예측 준비 중" : "이 동네는 준비 중"}</p>}
            </div>
            <div className={s.card} data-card="vital">
              <p className={s.cardT}>골목 밤 장사 비중</p>
              {st ? (
                <>
                  <p className={s.cardW} data-tone={NIGHT_STEPS[ntOn].tone}>밤 9~12시 {st.night}%</p>
                  <StepMeter steps={NIGHT_STEPS} on={ntOn} name="서울 중앙값 대비 밤 외식 비중" />
                  <p className={s.cardS}>서울 상권 중앙값 {NIGHT_MEDIAN}%</p>
                </>
              ) : <p className={s.cardNone}>{cr ? "근처 상권 자료 준비 중" : "이 동네는 준비 중"}</p>}
            </div>
          </div>
          <div className={s.close} data-sec="close" data-kind={al ? "limit" : noLimit ? "free" : "ask"}>
            <p className={s.closeT}>정리 시각 <Src k="ordinance" /></p>
            {al ? (
              <p className={s.closeW}><b>{korTime(al.stop)} 금지{al.est ? "(추정)" : ""}</b><span>{korTime(al.alert)} 알림</span></p>
            ) : noLimit ? (
              <p className={s.closeW}><b>시간 제한 없음</b><span>조례상 바깥 영업 금지 시각 없음 · 알림 없음</span></p>
            ) : (
              <p className={s.closeW}><b>구청에 확인</b><span>{vd.head}</span></p>
            )}
            <p className={s.small}>{vd.basis}</p>
          </div>
        </section>

        {/* ── 타임라인 ── */}
        <section className={s.sec} data-sec="weather">
          <h2 className={s.h2}>오늘 밤 타임라인 17~24시 <Src k={[]} calc={`기상청 단기예보(공공데이터포털 VilageFcstInfoService_2.0) · 격자 ${wx ? `${wx.nx},${wx.ny}` : "—"} · ${wx?.base ?? "—"} · 판단 기준: ${WEATHER_RULE} · 권장 띠 = 그 시각에 「권하지 않음」 조건이 없고 금지 시각 전`} /></h2>
          {wx ? (
            <>
              <NightTimeline line={wx.line} stop={al?.stop ?? null} alert={al?.alert ?? null} />
              <details className={s.more}>
                <summary>시각별 표로 보기</summary>
                <table className={s.tbl}>
                  <thead><tr><th>시각</th><th>기온</th><th>강수확률</th><th>바람</th></tr></thead>
                  <tbody>
                    {wx.line.map((r) => (
                      <tr key={r.t}><td>{r.t}시</td><td>{r.tmp ?? "—"}℃</td><td>{r.pop ?? "—"}%</td><td>{r.wsd ?? "—"}m/s</td></tr>
                    ))}
                  </tbody>
                </table>
              </details>
              <p className={s.small}>기상청 {wx.base} · 날씨 판단은 18~24시 중 가장 나쁜 시각 기준</p>
            </>
          ) : <p className={s.empty}>준비 중 — 지금 예보를 불러올 수 없어요. 잠시 뒤 다시 열어 주세요.</p>}
        </section>

        {/* ── 동네 인파 ── */}
        <section className={s.sec} data-sec="crowd">
          <h2 className={s.h2}>동네 인파 12시간 예측 {cr && <Src k={[]} calc={`서울시 실시간 도시데이터 citydata ${cr.area}(${cr.code}) 12시간 인구 예측(FCST_PPLTN 최소~최대) · ${cr.time} 발표 · 역 주변 전체 인원이라 가게 손님 수와 달라요`} />}</h2>
          {cr ? (
            <>
              <p className={s.small} data-testid="crowd-place">{near}</p>
              {peak && <p className={s.big}><b>{Number(peak.t)}시 「{peak.lvl}」 가장 붐빔</b><span className={s.sub}>{man(peak.min)}~{man(peak.max)}명 예측 · {cr.time.slice(11)} 서울시 발표</span></p>}
              {cr.fcst.length > 0 ? <CrowdBars fcst={cr.fcst} /> : <p className={s.empty}>예측 곡선 준비 중</p>}
              <p className={s.small}>막대 = 서울시가 예측한 인구 범위(최소~최대). 색 = 서울시 혼잡 4단계.</p>
            </>
          ) : <p className={s.empty} data-testid="crowd-none">이 동네는 준비 중이에요. 서울시 실시간 도시데이터 장소에서 1.5km 넘게 떨어져 있어요.</p>}
        </section>

        {/* ── 골목 밤 장사 시간대 (K시간대 근거) ── */}
        <section className={s.sec} data-sec="vital">
          <h2 className={s.h2}>골목 밤 장사 시간대 {st && <Src k={[]} calc={`서울시 상권분석서비스(VwsmTrdarSelngQq) ${st.quarter.slice(0, 4)}년 ${st.quarter.slice(4)}분기 · 상권 ${st.name} 외식업 시간대별 금액 비중 · 서울 상권 중앙값 ${NIGHT_MEDIAN}% (T-136) · 지금 골목 활기는 골목 레이더에서`} />}</h2>
          {st ? (
            <>
              <p className={s.subH}>밤 9~12시 외식 비중</p>
              <NightCompare night={st.night} median={NIGHT_MEDIAN} name={st.name} />
              <p className={s.subH}>시간대별 외식 비중 · 상권 {st.name}</p>
              <SlotBars slots={st.slots} />
              <p className={s.small}>서울시 상권분석서비스 {st.quarter.slice(0, 4)}년 {st.quarter.slice(4)}분기 · 구간 길이가 달라요(00~06은 6시간, 21~24는 3시간)</p>
            </>
          ) : <p className={s.empty}>{cr ? "이 장소 근처 상권 자료가 없어 준비 중이에요." : "이 동네는 준비 중이에요."}</p>}
        </section>

        {/* ── 내 가게 체크 ── */}
        <section className={s.sec} data-sec="mine">
          <h2 className={s.h2}>내 가게 체크</h2>
          <DailyMine shopId={shop.id} base={base} />
        </section>

        <footer className={s.foot}>
          <p>데이터 출처: 기상청 단기예보 · 서울시 실시간 도시데이터 · 서울시 상권분석서비스 · 국가법령정보센터 자치법규 · 이 브라우저에 저장한 가게 정보</p>
          <p className={s.footB}>참고용 · 최종 결정은 구청</p>
        </footer>
        <div className={`${s.radar} noprint`}>
          <Link href={`${base}/live`} className={s.radarBtn} data-testid="radar-link">지금 값은 골목 레이더에서 →<span>인파·활기·날씨를 5분마다</span></Link>
        </div>
        <PdfButton file={file} />
      </article>
    </main>
  );
}
