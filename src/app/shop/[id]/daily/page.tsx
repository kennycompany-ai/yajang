// 오늘 밤 예측 리포트 — 가게·날짜별 A4 2쪽 (T-189 → T-192 예측만 → T-198 출처·간격 재작업).
// 1쪽 = 표지 띠 · 오늘 밤 한눈에 · 정리 시각 · 날씨 타임라인 / 2쪽 = 인파 예측 · 골목 시간대 · 내 가게 체크 · 데이터 출처 표.
// 모든 칸 바로 아래 출처 줄(자료명 · 기관 · 발표/기준 시각 · 자료 번호), 계산값은 「계산:」 줄로 따로. 자료 번호·링크는 공식 페이지에서 확인한 값만.
// 지금 값(현재 혼잡·지금 활기·관측 미세먼지)은 골목 레이더(/shop/{id}/live).
// 쓰지 않는 것: 매출 금액·손님 수 예측 숫자, 가격, 광고 문구. (시간대 비중 %와 서울시 인구 예측 범위는 공공 통계라 씀)
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import namhyeon from "@/data/namhyeon.json";
import { crowdOf, distText, PLACE_QUARTER, SEOUL_NIGHT_MEDIAN } from "@/lib/crowd";
import { kstDate } from "@/lib/doccode";
import { tonightWeather, WEATHER_RULE } from "@/lib/kma";
import { korTime } from "@/lib/profile";
import { alertOf } from "@/lib/report";
import { getShopAny, verdictAny } from "@/lib/shops";
import { CrowdBars, NightCompare, NightTimeline, SlotBars, StepMeter } from "./charts";
import { DailyDay, DailyMine, PdfButton } from "./DailyClient";
import s from "./daily.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "오늘 밤 예측 리포트 — 야장 길잡이", robots: { index: false } };

const DOW = "일월화수목금토";
const man = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만` : n.toLocaleString("ko-KR"));
const WX_STEPS = [{ label: "권하지 않음", tone: "bad" }, { label: "보통", tone: "mid" }, { label: "좋음", tone: "good" }];
const CROWD_STEPS = [{ label: "여유", tone: "l1" }, { label: "보통", tone: "l2" }, { label: "약간 붐빔", tone: "l3" }, { label: "붐빔", tone: "l4" }];
const NIGHT_STEPS = [{ label: "중앙값 아래", tone: "v1" }, { label: "비슷", tone: "v2" }, { label: "높음", tone: "v3" }];
const LV = ["여유", "보통", "약간 붐빔", "붐빔"];
const QTR = `${PLACE_QUARTER.slice(0, 4)}년 ${PLACE_QUARTER.slice(4)}분기`;

/** 출처 — 공식 페이지에서 자료 번호·이름을 확인한 것만 (2026-12-19) */
const SRC = {
  kma: { name: "단기예보 조회서비스", org: "기상청", no: "공공데이터포털 15084084", url: "https://www.data.go.kr/data/15084084/openapi.do" },
  city: { name: "실시간 도시데이터", org: "서울특별시", no: "서울 열린데이터 OA-21285", url: "https://data.seoul.go.kr/dataList/OA-21285/A/1/datasetView.do" },
  area: { name: "실시간 인구데이터 — 주요 121장소 영역", org: "서울특별시", no: "서울 열린데이터 OA-21778", url: "https://data.seoul.go.kr/dataList/OA-21778/A/1/datasetView.do" },
  sales: { name: "상권분석서비스(추정매출-상권)", org: "서울특별시", no: "서울 열린데이터 OA-15572", url: "https://data.seoul.go.kr/dataList/OA-15572/S/1/datasetView.do" },
  trdar: { name: "상권분석서비스(영역-상권)", org: "서울특별시", no: "서울 열린데이터 OA-15560", url: "https://data.seoul.go.kr/dataList/OA-15560/S/1/datasetView.do" },
};
type SrcItem = { name: string; org: string; at: string; no: string; url?: string };

/** 칸 아래 출처 줄 — 「자료명 · 기관 · 시각 · 자료 번호」 + 계산 줄 */
function SrcLine({ items, calc }: { items: SrcItem[]; calc?: string }) {
  return (
    <div className={s.src}>
      {items.map((x) => (
        <p key={x.name} className={s.srcL}>
          <b>출처</b> {x.url ? <a href={x.url} target="_blank" rel="noreferrer">{x.name}</a> : x.name} · {x.org} · {x.at} · {x.no}
        </p>
      ))}
      {calc && <p className={s.srcL}><b>계산</b> {calc}</p>}
    </div>
  );
}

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
  const file = `야장길잡이_예측리포트_${shop.name.replace(/[\\/:*?"<>|\s]+/g, "")}_${date}`;
  const wxOn = wx ? ["권하지 않음", "보통", "좋음"].indexOf(wx.level) : -1;
  const peak = cr?.fcst.length ? cr.fcst.reduce((a, f) => (LV.indexOf(f.lvl) > LV.indexOf(a.lvl) || (f.lvl === a.lvl && f.max > a.max) ? f : a)) : null;
  const crOn = peak ? LV.indexOf(peak.lvl) : -1;
  const st = cr?.street.k != null ? cr.street : null;
  const med = SEOUL_NIGHT_MEDIAN;
  const ntOn = st ? (st.night >= med * 1.1 ? 2 : st.night <= med * 0.9 ? 0 : 1) : -1;
  const near = cr ? `${cr.place} 근처 · ${distText(cr.m)}` : null;

  // 조례 출처 — 관악은 시범 상세 데이터(조례 번호·공포일·원문 링크), 그 밖은 구별 조례 이름
  const ordSrc: SrcItem = shop.gu === "관악구"
    ? { name: `${namhyeon.ordin.name} 제5조`, org: "서울특별시 관악구", at: `${namhyeon.ordin.promulgated} 공포 (${namhyeon.ordin.no})`, no: "국가법령정보센터 자치법규", url: namhyeon.ordin.url }
    : shop.ord
      ? { name: shop.ord.name, org: `서울특별시 ${shop.gu}`, at: "2026-12-17 확인", no: "국가법령정보센터 자치법규", url: `https://www.law.go.kr/자치법규/${shop.ord.name.replace(/\s+/g, "")}` }
      : { name: `${shop.gu} 식품접객업 옥외영업 조례 — 찾지 못함`, org: "법제처", at: "2026-12-17 자치법규 검색", no: "국가법령정보센터", url: "https://www.law.go.kr" };
  const wxSrc: SrcItem | null = wx ? { ...SRC.kma, at: `${wx.issued} 발표 · 격자 ${wx.nx},${wx.ny}` } : null;
  const citySrc: SrcItem | null = cr ? { ...SRC.city, name: `${SRC.city.name}(${cr.area})`, at: `${cr.time} 발표` } : null;
  const salesSrc: SrcItem | null = st ? { ...SRC.sales, at: `${QTR} · 상권 ${st.name}` } : null;
  const table: SrcItem[] = [
    wxSrc && { ...SRC.kma, at: wxSrc.at },
    citySrc && { ...SRC.city, at: citySrc.at },
    cr && { ...SRC.area, at: "2026-12-19 내려받음 · 장소 영역 면적 중심" },
    st && { ...SRC.sales, at: QTR },
    st && { ...SRC.trdar, at: "2026-12-19 조회 · 상권 중심점" },
    ordSrc,
  ].filter((x): x is SrcItem => !!x);

  return (
    <main className={`wrap ${s.page}`}>
      <style>{"@page { size: A4; margin: 12mm; }"}</style>
      <article className={s.doc} data-testid="daily-report">
        {/* ───────────── 1쪽 ───────────── */}
        <div className={s.sheet} data-sheet="1">
          <header className={s.head}>
            <div className={s.band}>
              <span>야장 길잡이 · 오늘 밤 예측 리포트</span>
              <span className={s.badge} data-testid="paid-badge">유료 · 매일 예측 리포트</span>
            </div>
            <div className={s.headBody}>
              <div className={s.headMain}>
                <h1 className={s.title}>{shop.name}</h1>
                <p className={s.addr}>{shop.addr}</p>
              </div>
              <dl className={s.meta}>
                <div><dt>날짜</dt><dd>{dateLabel}</dd></div>
                <div><dt>오늘</dt><dd><DailyDay shopId={shop.id} date={date} /></dd></div>
                <div className={s.noRow}><dt>보고서 번호</dt><dd className={s.no}>{no}</dd></div>
              </dl>
            </div>
            {past && <p className={s.note} role="note">지난 날짜 보고서예요. 날씨·인파 예측은 지금 발표된 값으로 다시 보여 드려요.</p>}
          </header>

          <section className={s.panel} data-sec="glance">
            <h2 className={s.h2}>오늘 밤 한눈에</h2>
            <div className={s.cards}>
              <div className={s.card} data-card="weather">
                <p className={s.cardT}>바깥 날씨 예보</p>
                {wx ? (
                  <>
                    <p className={s.cardW} data-tone={WX_STEPS[wxOn]?.tone}>{wx.level === "권하지 않음" ? "권하지 않음" : `바깥 자리 ${wx.level}`}</p>
                    <StepMeter steps={WX_STEPS} on={wxOn} name="바깥 날씨" />
                    <p className={s.cardS}>{wx.reason}</p>
                  </>
                ) : <p className={s.cardNone}>준비 중</p>}
                <p className={s.cardSrc}>{wx ? `기상청 단기예보 · ${wx.issued} 발표` : "기상청 단기예보 · 불러오지 못함"}</p>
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
                <p className={s.cardSrc}>{cr ? `서울시 실시간 도시데이터 · ${cr.time} 발표` : "서울시 실시간 도시데이터 · 1.5km 안 장소 없음"}</p>
              </div>
              <div className={s.card} data-card="vital">
                <p className={s.cardT}>골목 밤 장사 비중</p>
                {st ? (
                  <>
                    <p className={s.cardW} data-tone={NIGHT_STEPS[ntOn].tone}>밤 9~12시 {st.night}%</p>
                    <StepMeter steps={NIGHT_STEPS} on={ntOn} name="서울 중앙값 대비 밤 외식 비중" />
                    <p className={s.cardS}>서울 상권 중앙값 {med}%</p>
                  </>
                ) : <p className={s.cardNone}>{cr ? "근처 상권 자료 준비 중" : "이 동네는 준비 중"}</p>}
                <p className={s.cardSrc}>서울시 상권분석서비스 · {QTR}</p>
              </div>
            </div>
          </section>

          <section className={s.panel} data-sec="close" data-kind={al ? "limit" : noLimit ? "free" : "ask"}>
            <h2 className={s.h2}>정리 시각</h2>
            {al ? (
              <p className={s.closeW}><b>{korTime(al.stop)} 바깥 영업 금지{al.est ? "(추정)" : ""}</b><span>{korTime(al.alert)}에 「30분 뒤 종료」 알림</span></p>
            ) : noLimit ? (
              <p className={s.closeW}><b>시간 제한 없음</b><span>조례상 바깥 영업 금지 시각 없음 · 알림 없음</span></p>
            ) : (
              <p className={s.closeW}><b>구청에 확인</b><span>{vd.head}</span></p>
            )}
            <p className={s.body}>{vd.basis}</p>
            <SrcLine items={[ordSrc]} calc="가게 자리의 용도지역(주거·상업 등)과 조례의 지역별 금지 시각을 맞춰 봄 — 야장 길잡이 판정" />
          </section>

          <section className={s.panel} data-sec="weather">
            <h2 className={s.h2}>오늘 밤 날씨 17~24시</h2>
            {wx ? (
              <>
                <div className={s.narrow}><NightTimeline line={wx.line} stop={al?.stop ?? null} alert={al?.alert ?? null} /></div>
                <div className={s.wide}><NightTimeline line={wx.line} stop={al?.stop ?? null} alert={al?.alert ?? null} w={560} /></div>
                <details className={s.more}>
                  <summary>시각별 표로 보기</summary>
                  <table className={s.tbl}>
                    <thead><tr><th>시각</th><th>기온</th><th>강수확률</th><th>바람</th></tr></thead>
                    <tbody>
                      {wx.line.map((r) => <tr key={r.t}><td>{r.t}시</td><td>{r.tmp ?? "—"}℃</td><td>{r.pop ?? "—"}%</td><td>{r.wsd ?? "—"}m/s</td></tr>)}
                    </tbody>
                  </table>
                </details>
              </>
            ) : <p className={s.empty}>준비 중 — 지금 예보를 불러올 수 없어요.</p>}
            <SrcLine items={[wxSrc ?? { ...SRC.kma, at: "불러오지 못함" }]} calc={`바깥 영업 판단(18~24시 중 가장 나쁜 시각) — ${WEATHER_RULE}`} />
          </section>
        </div>

        {/* ───────────── 2쪽 ───────────── */}
        <div className={s.sheet} data-sheet="2">
          <div className={s.pair}>
            <section className={s.panel} data-sec="crowd">
              <h2 className={s.h2}>동네 인파 12시간 예측</h2>
              {cr ? (
                <>
                  <p className={s.body} data-testid="crowd-place">{near}</p>
                  {peak && <p className={s.lead}><b>{Number(peak.t)}시 「{peak.lvl}」 가장 붐빔</b> · {man(peak.min)}~{man(peak.max)}명</p>}
                  {cr.fcst.length > 0 ? <CrowdBars fcst={cr.fcst} /> : <p className={s.empty}>예측 준비 중</p>}
                  <p className={s.body}>막대 = 서울시가 예측한 장소 전체 인원 범위(가게 손님 수 아님). 색 = 서울시 혼잡 4단계.</p>
                </>
              ) : <p className={s.empty} data-testid="crowd-none">이 동네는 준비 중이에요. 서울시 실시간 도시데이터 장소에서 1.5km 넘게 떨어져 있어요.</p>}
              <SrcLine items={citySrc ? [citySrc, { ...SRC.area, at: "가게에서 가장 가까운 장소" }] : [{ ...SRC.area, at: "1.5km 안 장소 없음" }]} />
            </section>

            <section className={s.panel} data-sec="vital">
              <h2 className={s.h2}>골목 밤 장사 시간대</h2>
              {st ? (
                <>
                  <p className={s.sub3}>밤 9~12시 외식 비중</p>
                  <NightCompare night={st.night} median={med} name={st.name} />
                  <p className={s.sub3}>시간대별 외식 비중</p>
                  <SlotBars slots={st.slots} />
                  <p className={s.body}>구간 길이가 달라요(00~06은 6시간, 21~24는 3시간).</p>
                </>
              ) : <p className={s.empty}>{cr ? "이 장소 근처 상권 자료가 없어 준비 중이에요." : "이 동네는 준비 중이에요."}</p>}
              <SrcLine
                items={salesSrc && st ? [salesSrc, { ...SRC.trdar, at: `장소에서 가장 가까운 상권 ${st.name}` }] : [{ ...SRC.sales, at: QTR }]}
                calc={`외식업(CS1 계열) 시간대 금액 ÷ 분기 전체 금액 = 비중 %(금액은 표시하지 않음). 서울 중앙값 ${med}% = 같은 분기 외식 매출이 있는 1,470개 상권의 21~24시 비중 중앙값`}
              />
            </section>
          </div>

          <section className={s.panel} data-sec="mine">
            <h2 className={s.h2}>내 가게 체크</h2>
            <DailyMine shopId={shop.id} base={base} />
            <SrcLine items={[{ name: "사장님이 저장한 가게 정보", org: "이 브라우저", at: "보고서를 연 때", no: "서버로 보내지 않음" }]} />
          </section>

          <section className={s.panel} data-sec="sources">
            <h2 className={s.h2}>데이터 출처</h2>
            <table className={s.srcTbl}>
              <thead><tr><th>자료</th><th>기관</th><th>기준 시각</th><th>링크</th></tr></thead>
              <tbody>
                {table.map((x) => (
                  <tr key={x.name}><td>{x.name}</td><td>{x.org}</td><td>{x.at}</td><td>{x.url ? <a href={x.url} target="_blank" rel="noreferrer">{x.no}</a> : x.no}</td></tr>
                ))}
              </tbody>
            </table>
          </section>

          <footer className={s.foot}>
            <span className={s.footB}>참고용 · 최종 결정은 구청</span>
            <span>{no}</span>
          </footer>
        </div>

        <div className={`${s.actions} noprint`}>
          <Link href={`${base}/live`} className={s.radarBtn} data-testid="radar-link">지금 값은 골목 레이더에서 →<span>인파·활기·날씨를 5분마다</span></Link>
          <PdfButton file={file} />
        </div>
      </article>
    </main>
  );
}
