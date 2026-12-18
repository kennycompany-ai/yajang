// 사장님 상세 보고서 — 가게·날짜별 한 장 (T-189). 양식 기준 = 본선/기획/T150-영업보고서_샘플.md (B) · 활기 공식 = T136.
// 문서 양식: 머리(야장 길잡이·가게·날짜·보고서 번호) / 본문 ①~⑤ / 바닥 출처 줄. 휴대폰 390 · A4 인쇄(PDF 받기 = 브라우저 인쇄) 둘 다.
// 데이터: ① 기상청 단기예보(서울 전체) ② 구별 조례(서울 전체) ③④ citydata 주요 121곳 중 가게에서 가장 가까운 곳(1.5km 넘으면 「이 동네는 준비 중」) ⑤ 브라우저 기록.
// 쓰지 않는 것: 매출·손님 수 예측 숫자, 가격, 광고 문구.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Src from "@/components/Src";
import { crowdOf, distText } from "@/lib/crowd";
import { kstDate } from "@/lib/doccode";
import { tonightWeather, WEATHER_RULE } from "@/lib/kma";
import { korTime } from "@/lib/profile";
import { alertOf } from "@/lib/report";
import { getShopAny, verdictAny } from "@/lib/shops";
import { DailyDay, DailyMine, PdfButton } from "./DailyClient";
import s from "./daily.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "상세 보고서 — 야장 길잡이", robots: { index: false } };

const DOW = "일월화수목금토";
const man = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만` : n.toLocaleString("ko-KR"));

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
  const night = cr?.fcst.filter((f) => Number(f.t) >= 17 || Number(f.t) <= 1) ?? [];
  const maxP = Math.max(1, ...night.map((f) => f.max));
  const file = `야장길잡이_${shop.name.replace(/[\\/:*?"<>|\s]+/g, "")}_${date}`;

  return (
    <main className={`wrap ${s.page}`}>
      <article className={s.doc} data-testid="daily-report">
        <header className={s.head}>
          <p className={s.brand}>야장 길잡이 · 사장님 보고서 <span className={s.badge} data-testid="paid-badge">유료 구독 · 매일 리포트</span></p>
          <h1 className={s.title}>{shop.name}</h1>
          <dl className={s.meta}>
            <div><dt>날짜</dt><dd>{dateLabel}</dd></div>
            <div className={s.noRow}><dt>보고서 번호</dt><dd className={s.no}>{no}</dd></div>
            <div><dt>오늘</dt><dd><DailyDay shopId={shop.id} date={date} /></dd></div>
          </dl>
          <p className={s.addr}>{shop.addr}</p>
          {past && <p className={s.note} role="note">지난 날짜 보고서예요. 날씨·인파는 지금 값으로 다시 보여 드려요.</p>}
        </header>

        <section className={s.sec} data-sec="weather">
          <h2>① 오늘 밤 바깥 영업 날씨 <Src k={[]} calc={`기상청 단기예보(공공데이터포털 VilageFcstInfoService_2.0) · 격자 ${wx ? `${wx.nx},${wx.ny}` : "—"} · ${wx?.base ?? "—"} · 판단 기준: ${WEATHER_RULE}`} /></h2>
          {wx ? (
            <>
              <p className={s.big} data-level={wx.level}><b>{wx.level === "좋음" ? "바깥 자리 좋음" : wx.level === "보통" ? "바깥 자리 보통" : "바깥 자리 권하지 않음"}</b><span className={s.sub}>{wx.reason}</span></p>
              <table className={s.tbl}>
                <thead><tr><th>시각</th><th>기온</th><th>강수확률</th><th>바람</th></tr></thead>
                <tbody>
                  {wx.rows.map((r) => (
                    <tr key={r.t}><td>{r.t}시</td><td>{r.tmp ?? "—"}℃</td><td>{r.pop ?? "—"}%</td><td>{r.wsd ?? "—"}m/s</td></tr>
                  ))}
                </tbody>
              </table>
              {cr?.pm25 && <p className={s.small}>초미세먼지 {cr.pm25} · 미세먼지 {cr.pm10} ({cr.area} {cr.airTime} 관측) — 판단에는 넣지 않고 따로 보여 드려요 <Src k={[]} calc="서울시 실시간 도시데이터 citydata WEATHER_STTS" /></p>}
            </>
          ) : <p className={s.empty}>지금 불러올 수 없어요. 잠시 뒤 다시 열어 주세요.</p>}
        </section>

        <section className={s.sec} data-sec="close">
          <h2>② 정리 시각 <Src k="ordinance" /></h2>
          {al ? (
            <p className={s.big}><b>{korTime(al.stop)}부터 바깥 영업 금지{al.est ? "(추정)" : ""}</b><span className={s.sub}>{korTime(al.alert)}에 「30분 뒤 종료」 알림</span></p>
          ) : noLimit ? (
            <p className={s.big}><b>조례상 바깥 영업 금지 시각 없음</b><span className={s.sub}>알림 없음</span></p>
          ) : (
            <p className={s.big}><b>구청에 확인</b><span className={s.sub}>{vd.head}</span></p>
          )}
          <p className={s.small}>{vd.basis}</p>
        </section>

        <section className={s.sec} data-sec="crowd">
          <h2>③ 동네 인파 {cr && <Src k={[]} calc={`서울시 실시간 도시데이터 citydata ${cr.area}(${cr.code}) 인구 혼잡도·12시간 인구 예측 · ${cr.time} 기준 · 역 주변 전체 인원이라 가게 손님 수와 달라요`} />}</h2>
          {cr ? (
            <>
              <p className={s.small} data-testid="crowd-place">{cr.place} 근처 · {distText(cr.m)}</p>
              <p className={s.big}><b>{cr.area} 지금 「{cr.lvl}」</b><span className={s.sub}>{man(cr.min)}~{man(cr.max)}명 · {cr.time.slice(11)} 기준</span></p>
              {night.length > 0 && (
                <div className={s.curve} role="img" aria-label={`${cr.area} 오늘 밤 인구 예측 곡선`}>
                  {night.map((f) => (
                    <div key={f.t} className={s.bar}>
                      <span className={s.fill} style={{ height: `${Math.round((f.max / maxP) * 100)}%` }} data-lvl={f.lvl} />
                      <span className={s.bt}>{Number(f.t)}시</span>
                      <span className={s.bl}>{f.lvl}</span>
                    </div>
                  ))}
                </div>
              )}
              <p className={s.small}>혼잡 단계는 서울시가 정한 4단계(여유·보통·약간 붐빔·붐빔)예요.</p>
            </>
          ) : <p className={s.empty} data-testid="crowd-none">이 동네는 준비 중이에요. 서울시 실시간 도시데이터 장소에서 1.5km 넘게 떨어져 있어요.</p>}
        </section>

        <section className={s.sec} data-sec="vital">
          <h2>④ 골목 활기 {cr?.vital && <Src k={[]} calc={`밤 골목 활기 = 100 × (0.8 × 음식 업종 결제 단계 + 0.2 × 인구 혼잡 단계) × 이 골목 21~24시 음식 매출 비중 ÷ 서울 중앙값 13.5%. 결제 단계 = 서울시 실시간 도시데이터(최근 4주 같은 요일·시간대 대비, 카드사 1곳 내국인 결제) · 매출 비중 = 서울시 상권분석 추정매출 최근 분기 · ${cr.vital.time} 지금 값`} />}</h2>
          {cr?.vital ? (
            <>
              <p className={s.big} data-vital={cr.vital.level}><b>{cr.vital.level === "평소보다 활기" ? "평소보다 활기 있어요" : cr.vital.level === "평소 수준" ? "평소 수준이에요" : "조용한 편이에요"}</b></p>
              <p className={s.small}>{cr.place} 근처 · {distText(cr.m)} · {cr.vital.time} 지금 값{cr.vital.noPay ? " · 지금은 음식 결제 단계가 없어 인구 혼잡만으로 계산했어요" : ""}</p>
            </>
          ) : <p className={s.empty}>이 동네는 준비 중이에요.</p>}
        </section>

        <section className={s.sec} data-sec="mine">
          <h2>⑤ 내 가게 체크</h2>
          <DailyMine shopId={shop.id} base={base} />
        </section>

        <footer className={s.foot}>
          <p>데이터 출처: 기상청 단기예보 · 서울시 실시간 도시데이터 · 서울시 상권분석 서비스 · 국가법령정보센터 자치법규 · 이 브라우저에 저장한 가게 정보</p>
          <p>참고용이에요. 최종 결정은 구청이 해요.</p>
        </footer>
      </article>
      <PdfButton file={file} />
    </main>
  );
}
