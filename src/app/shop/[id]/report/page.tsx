// 기본 보고서 (무료②) — 「야장 해요」 체크 뒤 사장님 화면 (5.4판 §3·§4, T-161 · T-159 §7 사장님 화면 규격)
// 첫 화면(휴대폰 390px, 스크롤 없이): 단계 표시 · 「사장님, 할 일이 N가지 남았어요」 · 할 일 카드(아이콘·한 줄·전화/서류) · 아래 고정 버튼 1개.
// 표·조문·연락처 전체·배치 지도·날씨는 지우지 않고 「더 보기」 안에 둔다. ?open=legal|minwon|layout|ref 이면 그 칸을 펼친다.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Src from "@/components/Src";
import { CallButton, More, OwnerFoot, OwnerPage, PlainTerm, TaskCard } from "@/components/owner";
import OwnerTop, { StateToggle } from "./OwnerTop";
import RoadFront, { type RFParams } from "../RoadFront";
import { FORMS, LINKS, TEL, telHref } from "@/lib/contacts";
import {
  alertOf, COMPLAINTS, CONTACTS, exampleTables, KEEP, MINWON, minwonOf, PACKAGE, PENALTY, TODAY_Q,
} from "@/lib/report";
import { byId } from "@/lib/shops";
import s from "./page.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "할 일 — 야장 길잡이", robots: { index: false } };

const F = ({ f }: { f: string }) => <span className={s.f}>[{f}]</span>;

export default async function ReportPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; qa?: string; open?: string } & RFParams> }) {
  const { id } = await params;
  const sp = await searchParams;
  const shop = byId.get(decodeURIComponent(id));
  if (!shop) notFound();
  const base = `/shop/${encodeURIComponent(shop.id)}`;
  const rep = `${base}/report`;
  const mw = minwonOf(shop.id);
  const al = alertOf(shop);
  const tables = exampleTables(shop);
  const open = (k: string) => sp.open === k;
  const anyOpen = sp.open != null || sp.qa != null || Object.keys(sp).some((k) => k.startsWith("rf_"));
  const w22 = MINWON.weather.rows.find((r) => r.t === "22시");

  // 아직 신고 안 함 — 할 일 카드 2개 (신고 함·알림·가게 정보는 OwnerTop 이 브라우저 기록으로 그림)
  const unfiledTodos = (
    <>
      <div data-todo="road">
        <TaskCard icon="table" title={<PlainTerm plain="길에 테이블 놓는 허가" legal="도로점용허가 (도로법 제61조)" />}>
          <p className={s.tSub}>신청하면 5일 걸려요</p>
          <CallButton num={TEL.roadNamhyeon.num} />
        </TaskCard>
      </div>
      <div data-todo="area">
        <TaskCard icon="doc" title={<PlainTerm plain="가게 넓이 바뀐 신고" legal="영업장 면적 변경신고 (식품위생법 시행규칙 제43조)" />}>
          <p className={s.tSub}>바꾼 날부터 7일 안에 해요</p>
          <CallButton num={TEL.hygiene.num} />
        </TaskCard>
      </div>
    </>
  );

  return (
    <main className={`wrap ${s.page}`}>
      <OwnerPage>
      <p className={s.back}><Link href={base}>← 가게 화면</Link></p>
      <OwnerTop shopId={shop.id} shopName={shop.name} base={base} al={al ? { alert: al.alert, stop: al.stop, est: !!al.est } : null}
        houseD={mw ? mw.house.d : null} unfiledTodos={unfiledTodos} done={sp.done} />

      {/* 더 보기 — 표·조문·연락처·배치·날씨·기록 */}
      <More label="더 보기" open={anyOpen} testId="more">

        <StateToggle shopId={shop.id} done={sp.done} />

        <details id="legal" className={s.det} open={open("legal")}>
          <summary>신고 절차·서류·비용·연락처</summary>
          <p className={s.small}><b>신고한 뒤 지킬 것</b></p>
          <ul className={s.keep}>{KEEP.map((k) => <li key={k}>{k}</li>)}</ul>
          <table className={s.tbl}>
            <thead><tr><th>순서</th><th>무엇</th><th>서류 · 제출처</th><th>기한 · 처리</th><th>비용</th></tr></thead>
            <tbody>
              {PACKAGE.map((p) => (
                <tr key={p.no}>
                  <td>{p.no}</td><td><b>{p.what}</b></td><td>{p.doc}</td><td>{p.when}</td><td>{p.cost} <F f={p.f} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={s.small}><b>어기면</b> — {PENALTY.text} <F f={PENALTY.f} /> <Src k={["road_permit", "form41", "form24"]} /></p>
          <div className={s.acts}>
            <Link className={s.doc} href={`${base}/draft`}>신청서 초안</Link>
            <Link className={s.doc} href={`${base}/plan`}>참고 도면 PDF</Link>
            <a className={s.doc} href={FORMS.change41.hwp} download>변경신고서 서식</a>
          </div>
          <p className={s.small}>온라인: 정부24 변경신고에 PDF 첨부 (<a href={LINKS.gov24Change} target="_blank" rel="noreferrer">정부24 안내</a>) · 오프라인: 출력·휴대폰으로 구청 방문 · 서류는 사장님이 직접 냅니다</p>
          <p className={s.small}>
            연락처 — {CONTACTS.map((c, i) => <span key={c.num}>{i > 0 && " · "}{c.dept} <a href={telHref(c)}>{c.num}</a></span>)}
          </p>
        </details>

        <details id="minwon" className={s.det} open={open("minwon")}>
          <summary>이웃 민원 막기 — {mw ? `앞집 ${mw.house.d}m` : "소음 기준"}</summary>
          {mw && shop.st !== "free" && (
            <p className={s.lead} data-line="noise">앞 주택 {mw.house.d}m · 22시부터 45dB → 22시부터 스피커 끄기(권장)</p>
          )}
          <table className={s.tbl}>
            <thead><tr><th>값</th><th>할 일</th></tr></thead>
            <tbody>
              {mw ? (
                <tr data-row="house">
                  <td>가장 가까운 주택까지 <b>{mw.house.d}m</b> ({mw.house.what}{mw.house.ref ? ` · ${mw.house.ref}` : ""}) <Src k="bld_title" /> <F f="F-841" /></td>
                  <td>바깥 자리를 주택 쪽에서 먼 쪽부터 채우기 (권장 · 근거 없음)</td>
                </tr>
              ) : (
                <tr><td>가장 가까운 주택까지 거리 — 준비 중</td><td>시연 가게 3곳만 계산했습니다</td></tr>
              )}
              <tr data-row="noise">
                <td>생활소음 규제기준 — 영향받는 쪽이 주거지역이면 저녁(18~22시) 50 · 야간(22~05시) 45dB, 그 밖의 지역이면 60 · 55dB <Src k="noise_rule" /> <F f="F-840·605" /></td>
                <td>22시부터 스피커 끄기 (권장)</td>
              </tr>
              {mw?.sdot && (
                <tr data-row="sdot">
                  <td>근처 소리 센서 평소 값 — {mw.sdot.place}: {mw.sdot.date} {mw.sdot.eve}, {mw.sdot.night} <Src k="sdot" /> <F f="F-842" /></td>
                  <td>표시만 — 법정 측정이 아닌 「골목 평소 소리」</td>
                </tr>
              )}
              <tr><td>연기·냄새</td><td>연기가 주택 창 쪽으로 가지 않게 (권장 · 법정 수치 기준 없음) <F f="F-604" /></td></tr>
            </tbody>
          </table>
          <p className={s.small}><b>자주 들어오는 민원 (서울 2025)</b> <F f="F-153" /> <Src k="complaint_stats" /></p>
          <table className={s.tbl}>
            <tbody>
              {COMPLAINTS.map((c) => <tr key={c.what}><td>{c.what} {c.n}건</td><td>→ {c.todo} <F f={c.f} /></td></tr>)}
            </tbody>
          </table>
        </details>

        <details id="layout" className={s.det} open={open("layout")}>
          <summary>가게 앞 테이블 배치 — {tables == null ? "도로 자료 없음" : tables > 0 ? `테이블 ${tables}개(예시)` : "펼 자리 거의 없음(예시)"}</summary>
          <RoadFront id={shop.id} lon={shop.lon} lat={shop.lat} sp={sp} />
          <div className={s.acts}><Link className={s.doc} href={`${base}/plan`}>참고 도면 PDF</Link></div>
        </details>

        <details id="ref" className={s.det} open={open("ref")}>
          <summary>날씨·골목 소리 (5/16 예시)</summary>
          <p>{MINWON.weather.station} {MINWON.weather.date} — {MINWON.weather.rows.map((r) => `${r.t} ${r.ta}℃ · 바람 ${r.ws}m/s · 비 ${r.rn}`).join(" / ")} <Src k="asos" /></p>
          {mw?.sdot ? <p>골목 평소 소리 — {mw.sdot.eve}, {mw.sdot.night}</p> : w22 && <p>22시 {w22.ta}℃</p>}
          <p className={s.small}>지난 공공 기록으로 보여 주는 예시 값입니다. 손님 수·매출을 예측하지 않습니다.</p>
        </details>


        <details id="today-q" className={s.det} open={sp.qa != null}>
          <summary>오늘의 질문 — {TODAY_Q.q}</summary>
          <p className={s.small}>답변은 우리 가게 보고서와, 가게를 알아볼 수 없게 묶은 동네 통계에 씁니다.</p>
          <div className={s.acts}>
            {TODAY_Q.opts.map((o) => (
              <Link key={o.k} className={sp.qa === o.k ? s.tOn : s.doc} href={`${rep}?qa=${o.k}#today-q`}>{o.label}</Link>
            ))}
          </div>
          {(() => {
            const a = TODAY_Q.opts.find((o) => o.k === sp.qa);
            return a ? <p data-qa={a.k}>답하면 내일 — {a.next} (시연용 답 · 저장 안 함)</p> : null;
          })()}
        </details>

        <details id="paid" className={s.det}>
          <summary>영업 도우미 (유료 · 준비 중)</summary>
          <p>골목 손님 흐름 알림 · 4주 기록으로 본 골목 시간대 곡선 · 이번 주 미리보기</p>
          <p className={s.small}>매출·손님 수 예측이 아닙니다. 합법·안전에 관한 내용은 모두 무료입니다.</p>
        </details>
        <p className={s.small}>시연 화면이라 누구나 누를 수 있어요.</p>
      </More>

      <OwnerFoot />
      </OwnerPage>
    </main>
  );
}
