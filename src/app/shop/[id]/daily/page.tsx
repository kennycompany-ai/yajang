// 사장님 상세 보고서 — 가게·날짜별 한 장 (T-189 고급형). 양식 기준 = 본선/기획/T150-영업보고서_샘플.md (B) · 활기 공식 = T136.
// 구성: 머리 띠 / 오늘 밤 한눈에(날씨·인파·활기 단계 + 정리 시각) / 타임라인 17~24시 / 동네 인파 예측 / 골목 활기 / 바깥 공기 / 내 가게 체크 / 출처 / PDF 받기.
// 데이터: 기상청 단기예보(서울 전체) · 구별 조례(서울 전체) · citydata 주요 121곳 중 가게에서 가장 가까운 곳(1.5km 넘으면 「준비 중」)
//         · 상권분석서비스 최근 분기 외식 시간대 비중 · 브라우저 기록. 데이터가 없는 칸은 차트를 그리지 않고 「준비 중」.
// 쓰지 않는 것: 매출 금액·손님 수 예측 숫자, 가격, 광고 문구. (시간대 비중 %와 서울시 인구 예측 범위는 공공 통계라 씀)
// 바깥 쾌적(체감 단계)은 공식이 레포에 없어 넣지 않는다 — 미세먼지 칩만, 판단에는 넣지 않음.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Src from "@/components/Src";
import { crowdOf, distText, NIGHT_MEDIAN } from "@/lib/crowd";
import { kstDate } from "@/lib/doccode";
import { tonightWeather, WEATHER_RULE } from "@/lib/kma";
import { korTime } from "@/lib/profile";
import { alertOf } from "@/lib/report";
import { getShopAny, verdictAny } from "@/lib/shops";
import { CrowdBars, NightCompare, NightTimeline, SlotBars, StepMeter, VitalGauge } from "./charts";
import { DailyDay, DailyMine, PdfButton } from "./DailyClient";
import s from "./daily.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "상세 보고서 — 야장 길잡이", robots: { index: false } };

const DOW = "일월화수목금토";
const man = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만` : n.toLocaleString("ko-KR"));
const WX_STEPS = [{ label: "권하지 않음", tone: "bad" }, { label: "보통", tone: "mid" }, { label: "좋음", tone: "good" }];
const CROWD_STEPS = [{ label: "여유", tone: "l1" }, { label: "보통", tone: "l2" }, { label: "약간 붐빔", tone: "l3" }, { label: "붐빔", tone: "l4" }];
const VITAL_STEPS = [{ label: "조용", tone: "v1" }, { label: "평소", tone: "v2" }, { label: "활기", tone: "v3" }];
const VITAL_WORD = { 조용: "조용한 편", "평소 수준": "평소 수준", "평소보다 활기": "평소보다 활기" } as const;
const AIR: Record<string, string> = { 좋음: "good", 보통: "mid", 나쁨: "bad", 매우나쁨: "bad", "매우 나쁨": "bad" };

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
  const crOn = cr ? ["여유", "보통", "약간 붐빔", "붐빔"].indexOf(cr.lvl) : -1;
  const vtOn = cr?.vital ? ["조용", "평소 수준", "평소보다 활기"].indexOf(cr.vital.level) : -1;
  const near = cr ? `${cr.place} 근처 · ${distText(cr.m)}` : null;

  return (
    <main className={`wrap ${s.page}`}>
      <article className={s.doc} data-testid="daily-report">
        <header className={s.head}>
          <div className={s.band}>
            <span>야장 길잡이 · 사장님 보고서</span>
            <span className={s.badge} data-testid="paid-badge">유료 구독 · 매일 리포트</span>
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
              <p className={s.cardT}>동네 인파</p>
              {cr ? (
                <>
                  <p className={s.cardW} data-tone={CROWD_STEPS[crOn]?.tone}>지금 「{cr.lvl}」</p>
                  <StepMeter steps={CROWD_STEPS} on={crOn} name="동네 인파" />
                  <p className={s.cardS}>{near}</p>
                </>
              ) : <p className={s.cardNone}>이 동네는 준비 중</p>}
            </div>
            <div className={s.card} data-card="vital">
              <p className={s.cardT}>골목 활기</p>
              {cr?.vital ? (
                <>
                  <p className={s.cardW} data-tone={VITAL_STEPS[vtOn]?.tone}>{VITAL_WORD[cr.vital.level]}</p>
                  <StepMeter steps={VITAL_STEPS} on={vtOn} name="골목 활기" />
                  <p className={s.cardS}>{cr.vital.time} 지금 값</p>
                </>
              ) : <p className={s.cardNone}>이 동네는 준비 중</p>}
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
          <h2 className={s.h2}>동네 인파 {cr && <Src k={[]} calc={`서울시 실시간 도시데이터 citydata ${cr.area}(${cr.code}) 인구 혼잡도·12시간 인구 예측(FCST_PPLTN 최소~최대) · ${cr.time} 기준 · 역 주변 전체 인원이라 가게 손님 수와 달라요`} />}</h2>
          {cr ? (
            <>
              <p className={s.small} data-testid="crowd-place">{near}</p>
              <p className={s.big}><b>{cr.area} 지금 「{cr.lvl}」</b><span className={s.sub}>{man(cr.min)}~{man(cr.max)}명 · {cr.time.slice(11)} 기준</span></p>
              {cr.fcst.length > 0 ? <CrowdBars now={{ lvl: cr.lvl, min: cr.min, max: cr.max, time: cr.time }} fcst={cr.fcst} /> : <p className={s.empty}>예측 곡선 준비 중</p>}
              <p className={s.small}>막대 = 서울시가 예측한 인구 범위(최소~최대). 색 = 서울시 혼잡 4단계.</p>
            </>
          ) : <p className={s.empty} data-testid="crowd-none">이 동네는 준비 중이에요. 서울시 실시간 도시데이터 장소에서 1.5km 넘게 떨어져 있어요.</p>}
        </section>

        {/* ── 골목 활기 ── */}
        <section className={s.sec} data-sec="vital">
          <h2 className={s.h2}>골목 활기 {cr?.vital && <Src k={[]} calc={`밤 골목 활기 = 100 × (0.8 × 음식 업종 결제 단계 + 0.2 × 인구 혼잡 단계) × K시간대. K시간대 = 이 골목 21~24시 외식 비중 ÷ 서울 중앙값 ${NIGHT_MEDIAN}%. 결제 단계 = 서울시 실시간 도시데이터(최근 4주 같은 요일·시간대 대비) · 비중 = 서울시 상권분석서비스 ${cr.street.quarter.slice(0, 4)}년 ${cr.street.quarter.slice(4)}분기 · ${cr.vital.time} 지금 값`} />}</h2>
          {cr?.vital ? (
            <div className={s.vital}>
              <div className={s.vGauge}>
                <VitalGauge v={cr.vital.v} level={cr.vital.level} />
                <p className={s.vWord} data-vital={cr.vital.level}>{VITAL_WORD[cr.vital.level]}</p>
                <p className={s.small}>{near} · {cr.vital.time} 지금 값{cr.vital.noPay ? " · 지금은 음식 결제 단계가 없어 인구 혼잡만으로 계산했어요" : ""}</p>
              </div>
              <div className={s.vWhy}>
                <p className={s.subH}>밤 9~12시 외식 비중</p>
                <NightCompare night={cr.street.night} median={NIGHT_MEDIAN} name={cr.street.name} />
                <p className={s.subH}>시간대별 외식 비중 · 상권 {cr.street.name}</p>
                <SlotBars slots={cr.street.slots} />
                <p className={s.small}>서울시 상권분석서비스 {cr.street.quarter.slice(0, 4)}년 {cr.street.quarter.slice(4)}분기 · 구간 길이가 달라요(00~06은 6시간, 21~24는 3시간)</p>
              </div>
            </div>
          ) : <p className={s.empty}>{cr ? "이 장소 근처 상권 자료가 없어 준비 중이에요." : "이 동네는 준비 중이에요."}</p>}
        </section>

        {/* ── 바깥 공기 ── */}
        <section className={s.sec} data-sec="air">
          <h2 className={s.h2}>바깥 공기 {cr?.pm25 && <Src k={[]} calc="서울시 실시간 도시데이터 citydata WEATHER_STTS (PM25_INDEX·PM10_INDEX)" />}</h2>
          {cr?.pm25 ? (
            <>
              <div className={s.chips}>
                <span className={s.chip} data-tone={AIR[cr.pm25] ?? "mid"}><i />초미세먼지 <b>{cr.pm25}</b></span>
                {cr.pm10 && <span className={s.chip} data-tone={AIR[cr.pm10] ?? "mid"}><i />미세먼지 <b>{cr.pm10}</b></span>}
              </div>
              <p className={s.small}>{cr.area} {cr.airTime} 관측 · 날씨 판단에는 넣지 않고 따로 보여 드려요</p>
            </>
          ) : <p className={s.empty}>준비 중</p>}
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
        <PdfButton file={file} />
      </article>
    </main>
  );
}
