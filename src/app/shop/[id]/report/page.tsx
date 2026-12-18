// 기본 보고서 (무료②) — 「야장 해요」 체크 뒤 보는 화면 (5.4판 §3·§4, T-161 · T-159 §6 「한눈에·짧게」)
// 첫 화면(휴대폰 390px, 스크롤 없이): 상태 한 줄 + 요약 4줄(① 합법 ② 민원 ③ 배치 ④ 참고) + 체크인 + 알림 카드.
// 자세한 표·절차·지도는 지우지 않고 「자세히」(<details>)로 접는다. ?open=legal|minwon|layout|ref 이면 그 칸을 펼쳐 보여 준다.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Src from "@/components/Src";
import RoadFront, { type RFParams } from "../RoadFront";
import { FORMS, LINKS, telHref } from "@/lib/contacts";
import { prisma } from "@/lib/prisma";
import {
  alertOf, COMPLAINTS, CONTACTS, exampleTables, filedOf, KEEP, kindLabel, MINWON, minwonOf, PACKAGE, PENALTY, TODAY_Q,
} from "@/lib/report";
import { byId, verdict } from "@/lib/shops";
import { fmtTime, recentSince } from "@/lib/time";
import s from "./page.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "기본 보고서 — 야장 길잡이", robots: { index: false } };

const F = ({ f }: { f: string }) => <span className={s.f}>[{f}]</span>;

export default async function ReportPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; alert?: string; qa?: string; open?: string } & RFParams> }) {
  const { id } = await params;
  const sp = await searchParams;
  const shop = byId.get(decodeURIComponent(id));
  if (!shop) notFound();
  const base = `/shop/${encodeURIComponent(shop.id)}`;
  const rep = `${base}/report`;
  const v = verdict(shop);
  const [yesRows, recent] = await Promise.all([
    prisma.checkin.findMany({
      where: { shopId: shop.id, kind: { in: ["yes_filed", "yes_unfiled"] } },
      orderBy: { createdAt: "desc" }, take: 1,
    }),
    prisma.checkin.findMany({
      where: { shopId: shop.id, createdAt: { gte: recentSince() } },
      orderBy: { createdAt: "desc" }, take: 5,
    }),
  ]);
  const filed = filedOf(yesRows) === "yes_filed";
  const mw = minwonOf(shop.id);
  const al = alertOf(shop);
  const tables = exampleTables(shop);
  const open = (k: string) => sp.open === k;
  const more = (k: string) => `${rep}?open=${k}#${k}`;
  const w22 = MINWON.weather.rows.find((r) => r.t === "22시");

  // 요약 4줄 — 「값 → 할 일」
  const sumMinwon = mw ? `앞 주택 ${mw.house.d}m` : "22시부터 소음 기준 낮아짐";
  const sumLayout = tables == null ? "가게 앞 도로 자료 없음" : tables > 0 ? `테이블 ${tables}개(예시)` : "도로에 펼 자리 거의 없음(예시)";
  const sumRef = mw?.sdot ? "5/16 예시 · 41dB" : `5/16 예시 · 22시 ${w22?.ta ?? ""}℃`;

  return (
    <main className={`wrap ${s.page}`}>
      <p className={s.back}><Link href={base}>← 가게 화면</Link></p>
      <h1 className={s.h1}>{shop.name}</h1>
      <p className={s.sub}>바깥 영업: {v.head}</p>

      <div className={s.state} data-filed={filed ? "yes" : "no"}>
        <b>{filed ? "✔ 바깥 신고 했어요" : "⚠ 아직 신고 안 했어요"}</b>
        {(sp.done === "yes_filed" || sp.done === "yes_unfiled") && <span className={s.ok}>✓ 기록</span>}
        <form action="/api/checkin" method="post" className={s.toggle}>
          <input type="hidden" name="shopId" value={shop.id} />
          <button className={filed ? s.tOff : s.tOn} name="kind" value="yes_unfiled" type="submit">아직 안 했어요</button>
          <button className={filed ? s.tOn : s.tOff} name="kind" value="yes_filed" type="submit">바깥 신고 했어요</button>
        </form>
      </div>

      <ol className={s.sum} aria-label="요약">
        <li data-sum="legal">
          <span className={s.n}>① {filed ? "✔" : "⚠"}</span>
          <Link href={more("legal")}>{filed ? "신고 함 · 유지할 것 4가지" : "신고 2건 남음"}</Link>
          {!filed && <> → <Link className={s.act} href={`${base}/draft`}>신청서 초안</Link></>}
        </li>
        <li data-sum="minwon">
          <span className={s.n}>② ⚠</span>
          <Link href={more("minwon")}>{sumMinwon}</Link> → 22시 스피커 끄기
        </li>
        <li data-sum="layout">
          <span className={s.n}>③ ⚠</span>
          <Link href={more("layout")}>{sumLayout}</Link> → <Link className={s.act} href={`${base}/plan`}>도면 PDF</Link>
        </li>
        <li data-sum="ref">
          <span className={s.n}>④ ⓘ</span>
          <Link href={more("ref")}>{sumRef}</Link>
        </li>
      </ol>

      <section id="checkin" aria-label="체크인" className={s.ci}>
        {sp.done === "start" && <p className={s.ok}>✓ 야장 시작을 기록했습니다.</p>}
        {sp.done === "end" && <p className={s.ok}>✓ 정리 완료를 기록했습니다.</p>}
        <form action="/api/checkin" method="post" className={s.ciRow}>
          <input type="hidden" name="shopId" value={shop.id} />
          <input type="hidden" name="back" value="report" />
          <button className="btn go" name="kind" value="start" type="submit">🏮 야장 시작</button>
          <button className="btn ok" name="kind" value="end" type="submit">🧹 정리 완료</button>
        </form>
        {al ? (
          <div className={s.alertCard} data-alert={al.alert}>
            <span><b>🔔 {al.alert} 알림</b> — {al.stop}부터 바깥 영업 금지{al.est ? "(추정)" : ""} · 무료</span>
            <Link className={s.act} href={`${rep}?alert=1#checkin`}>지금 보내 보기</Link>
            {sp.alert === "1" && (
              <div className={s.toast} role="status">
                야장 길잡이 · {shop.name} — 30분 뒤({al.stop})부터 바깥 영업 금지 시간입니다. 손님 안내와 정리를 시작하세요.
              </div>
            )}
          </div>
        ) : (
          <div className={s.alertCard} data-alert="none">조례 시간 제한 없음 — 알림 없음</div>
        )}
      </section>

      <h2 className={s.moreH}>자세히</h2>

      {/* ① 합법 패키지 */}
      <details id="legal" className={s.det} open={open("legal")}>
        <summary>① {filed ? "유지할 것 · 합법 패키지" : "합법 패키지 — 절차·서류·비용·연락처"}</summary>
        {filed && <ul className={s.keep}>{KEEP.map((k) => <li key={k}>{k}</li>)}</ul>}
        <table className={s.tbl}>
          <thead><tr><th>순서</th><th>무엇</th><th>서류 · 제출처</th><th>기한 · 처리</th><th>비용</th></tr></thead>
          <tbody>
            {PACKAGE.map((p) => (
              <tr key={p.no}>
                <td>{p.no}</td>
                <td><b>{p.what}</b></td>
                <td>{p.doc}</td>
                <td>{p.when}</td>
                <td>{p.cost} <F f={p.f} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={s.small}><b>어기면</b> — {PENALTY.text} <F f={PENALTY.f} /> <Src k={["road_permit", "form41", "form24"]} /></p>
        <div className="row">
          <Link className="btn go" href={`${base}/draft`}>신청서 초안 (별지 제41호)</Link>
          <Link className="btn ghost" href={`${base}/plan`}>참고 도면 PDF</Link>
          <a className="btn ghost" href={FORMS.road24.hwp} download>도로점용허가 신청서 서식</a>
          <a className="btn ghost" href={FORMS.change41.hwp} download>변경신고서 서식</a>
        </div>
        <p className={s.small}>
          온라인: 정부24 변경신고에 PDF 첨부 (<a href={LINKS.gov24Change} target="_blank" rel="noreferrer">정부24 안내</a>) · 오프라인: 출력·휴대폰으로 구청 방문
        </p>
        <p className={s.small}>
          연락처 — {CONTACTS.map((c, i) => (
            <span key={c.num}>{i > 0 && " · "}{c.dept} <a href={telHref(c)}>{c.num}</a></span>
          ))}
        </p>
      </details>

      {/* ② 민원 예방 */}
      <details id="minwon" className={s.det} open={open("minwon")}>
        <summary>② 민원 예방 — {sumMinwon} → 22시 스피커 끄기</summary>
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
              <tr><td>가장 가까운 주택까지 거리 — 준비 중</td><td className="muted">시연 가게 3곳만 계산했습니다</td></tr>
            )}
            <tr data-row="noise">
              <td>생활소음 규제기준 — 영향받는 쪽이 주거지역이면 저녁(18~22시) 50 · 야간(22~05시) 45dB, 그 밖의 지역이면 60 · 55dB <Src k="noise_rule" /> <F f="F-840·605" /></td>
              <td>22시부터 스피커 끄기 (권장)</td>
            </tr>
            {mw?.sdot && (
              <tr data-row="sdot">
                <td>근처 소리 센서 평소 값 — {mw.sdot.place}: {mw.sdot.date} {mw.sdot.eve}, {mw.sdot.night} <Src k="sdot" /> <F f="F-842" /></td>
                <td className="muted">표시만 — 법정 측정이 아닌 「골목 평소 소리」</td>
              </tr>
            )}
            <tr>
              <td>연기·냄새</td>
              <td>연기가 주택 창 쪽으로 가지 않게 (권장 · 법정 수치 기준 없음) <F f="F-604" /></td>
            </tr>
          </tbody>
        </table>
        <h3 className={s.h3}>자주 들어오는 민원 (서울 2025) <F f="F-153" /> <Src k="complaint_stats" /></h3>
        <table className={s.tbl}>
          <tbody>
            {COMPLAINTS.map((c) => (
              <tr key={c.what}><td>{c.what} {c.n}건</td><td>→ {c.todo} <F f={c.f} /></td></tr>
            ))}
          </tbody>
        </table>
      </details>

      {/* ③ 가게 앞 배치 */}
      <details id="layout" className={s.det} open={open("layout")}>
        <summary>③ 가게 앞 배치 — {sumLayout} → 도면 PDF</summary>
        <RoadFront id={shop.id} lon={shop.lon} lat={shop.lat} sp={sp} />
        <div className="row"><Link className="btn ghost" href={`${base}/plan`}>참고 도면 PDF 받기</Link></div>
      </details>

      {/* ④ 영업 참고 데이터 */}
      <details id="ref" className={s.det} open={open("ref")}>
        <summary>④ 영업 참고 데이터 — {sumRef}</summary>
        <p>
          {MINWON.weather.station} {MINWON.weather.date} — {MINWON.weather.rows.map((r) => `${r.t} ${r.ta}℃ · 바람 ${r.ws}m/s · 비 ${r.rn}`).join(" / ")} <Src k="asos" />
        </p>
        {mw?.sdot && <p>골목 평소 소리 — {mw.sdot.eve}, {mw.sdot.night}</p>}
        <p className={s.small}>지난 공공 기록으로 보여 주는 예시 값입니다. 손님 수·매출을 예측하지 않습니다.</p>
      </details>

      {/* 체크인 기록 */}
      <details className={s.det}>
        <summary>최근 체크인 기록</summary>
        {recent.length > 0 ? (
          <table className={s.tbl}>
            <tbody>
              {recent.map((c) => <tr key={c.id}><td>{fmtTime(c.createdAt)}</td><td>{kindLabel(c.kind)}</td></tr>)}
            </tbody>
          </table>
        ) : <p className="muted">아직 기록이 없습니다.</p>}
        <p><Link href="/gu">구청 화면 보기 →</Link></p>
      </details>

      {/* 매일 한 질문 (T-127) */}
      <details id="today-q" className={s.det} open={sp.qa != null}>
        <summary>오늘의 질문 — {TODAY_Q.q}</summary>
        <p className={s.small}>답변은 우리 가게 보고서와, 가게를 알아볼 수 없게 묶은 동네 통계에 씁니다. 하루에 하나만 묻습니다.</p>
        <div className="row">
          {TODAY_Q.opts.map((o) => (
            <Link key={o.k} className={`btn ${sp.qa === o.k ? "go" : "ghost"}`} href={`${rep}?qa=${o.k}#today-q`}>{o.label}</Link>
          ))}
        </div>
        {(() => {
          const a = TODAY_Q.opts.find((o) => o.k === sp.qa);
          return a ? <p data-qa={a.k}>답하면 내일 — {a.next} <span className="pill">시연용 답 · 저장 안 함</span></p> : null;
        })()}
      </details>

      {/* 유료 확장 — 잠긴 칸 */}
      <details id="paid" className={s.det}>
        <summary>🔒 영업 도우미 (유료 · 확장 예정)</summary>
        <p>골목 손님 흐름 알림 · 4주 기록으로 본 골목 시간대 곡선 · 이번 주 미리보기</p>
        <p className={s.small}>매출·손님 수 예측이 아닙니다. 합법·안전에 관한 내용은 모두 무료입니다.</p>
      </details>

      <p className={s.foot}>참고용 · 최종 판단은 구청 · 서류는 사장님이 직접 냅니다 · 시연 화면이라 누구나 누를 수 있습니다</p>
    </main>
  );
}
