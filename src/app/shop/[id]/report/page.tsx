// 기본 보고서 (무료②) — 「야장 해요」 체크 뒤 보는 화면 (5.4판 §3·§4, T-161)
// 순서: ① 합법 패키지 → ② 민원 예방 → ③ 가게 앞 배치 → ④ 영업 참고 데이터 → 체크인
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Src from "@/components/Src";
import RoadFront, { type RFParams } from "../RoadFront";
import { FORMS, LINKS, telHref } from "@/lib/contacts";
import { prisma } from "@/lib/prisma";
import {
  alertOf, COMPLAINTS, TODAY_Q, CONTACTS, filedOf, KEEP, kindLabel, MINWON, minwonOf, PACKAGE, PENALTY,
} from "@/lib/report";
import { byId, verdict } from "@/lib/shops";
import { fmtTime, recentSince } from "@/lib/time";
import s from "./page.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "기본 보고서 — 야장 길잡이", robots: { index: false } };

const F = ({ f }: { f: string }) => <span className={s.f}>[{f}]</span>;

export default async function ReportPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; alert?: string; qa?: string } & RFParams> }) {
  const { id } = await params;
  const sp = await searchParams;
  const shop = byId.get(decodeURIComponent(id));
  if (!shop) notFound();
  const base = `/shop/${encodeURIComponent(shop.id)}`;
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
  const lastRun = recent.find((x) => x.kind === "start" || x.kind === "end");
  const running = lastRun?.kind === "start";

  const pkg = (
    <>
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
      <p className={s.small}><b>어기면</b> — {PENALTY.text} <F f={PENALTY.f} /></p>
      <div className="row">
        <Link className="btn go" href={`${base}/draft`}>신청서 초안 (별지 제41호)</Link>
        <Link className="btn ghost" href={`${base}/plan`}>참고 도면 PDF</Link>
        <a className="btn ghost" href={FORMS.road24.hwp} download>도로점용허가 신청서 서식 받기</a>
        <a className="btn ghost" href={FORMS.change41.hwp} download>변경신고서 서식 받기</a>
      </div>
      <p className={s.small}>
        온라인: 정부24 변경신고에 PDF를 첨부해 사장님이 직접 냅니다 (<a href={LINKS.gov24Change} target="_blank" rel="noreferrer">정부24 안내</a>) ·
        오프라인: 출력하거나 휴대폰에 담아 구청에 갑니다. 야장 길잡이는 서류를 대신 내지 않습니다.
      </p>
      <p className={s.small}>
        연락처 — {CONTACTS.map((c, i) => (
          <span key={c.num}>{i > 0 && " · "}{c.dept} <a href={telHref(c)}>{c.num}</a></span>
        ))}
      </p>
    </>
  );

  return (
    <main className="wrap">
      <p><Link href={base} className="muted">← {shop.name}</Link></p>
      <h1>{shop.name} — 기본 보고서</h1>
      <p className="muted">{shop.addr} · 조례상 바깥 영업 금지 시간: <b>{v.head}</b></p>

      <div className={`card ${s.state}`} data-filed={filed ? "yes" : "no"}>
        <div>
          지금 상태: <b>{filed ? "야장 해요 · 바깥 신고 했어요" : "야장 해요 · 아직 신고 안 했어요"}</b>
          {sp.done && (sp.done === "yes_filed" || sp.done === "yes_unfiled") && <span className={s.ok}> ✓ 기록했습니다</span>}
        </div>
        <form action="/api/checkin" method="post" className="row">
          <input type="hidden" name="shopId" value={shop.id} />
          <button className={`btn ${filed ? "ghost" : "go"}`} name="kind" value="yes_unfiled" type="submit">아직 안 했어요</button>
          <button className={`btn ${filed ? "go" : "ghost"}`} name="kind" value="yes_filed" type="submit">바깥 신고 했어요</button>
        </form>
      </div>

      {/* ① 합법 패키지 */}
      <section className={s.sec} id="legal" aria-label="① 합법 패키지">
        {filed ? (
          <>
            <h2>① 유지할 것</h2>
            <div className="card">
              <ul>{KEEP.map((k) => <li key={k}>{k}</li>)}</ul>
              <p className={s.small}>근거 <F f="F-325·323·321·706" /></p>
              <details>
                <summary>합법 패키지 전체 보기</summary>
                {pkg}
              </details>
            </div>
          </>
        ) : (
          <>
            <h2>① 합법 패키지 — 절차·서류·비용·연락처 <Src k={["road_permit", "form41", "form24"]} /></h2>
            <details className="card" open>
              <summary>신고 전에 할 일 (관악구)</summary>
              {pkg}
            </details>
          </>
        )}
      </section>

      {/* ② 민원 예방 */}
      <section className={s.sec} id="minwon" aria-label="② 민원 예방">
        <h2>② 민원 예방 <Src k={["noise_rule", "complaint_stats"]} /></h2>
        <div className="card">
          {mw && shop.st !== "free" && (
            <p className={s.lead} data-line="noise">앞 주택 {mw.house.d}m · 22시부터 45dB → 22시부터 스피커 끄기(권장)</p>
          )}
          <table className={s.tbl}>
            <thead><tr><th>값</th><th>할 일</th></tr></thead>
            <tbody>
              {mw ? (
                <tr data-row="house">
                  <td>
                    가장 가까운 주택까지 <b>{mw.house.d}m</b> ({mw.house.what}{mw.house.ref ? ` · ${mw.house.ref}` : ""}) <Src k="bld_title" /> <F f="F-841" />
                  </td>
                  <td>바깥 자리를 주택 쪽에서 먼 쪽부터 채우기 (권장 · 근거 없음)</td>
                </tr>
              ) : (
                <tr><td>가장 가까운 주택까지 거리 — 준비 중</td><td className="muted">시연 가게 3곳만 계산했습니다</td></tr>
              )}
              <tr data-row="noise">
                <td>
                  생활소음 규제기준 — 영향받는 쪽이 주거지역이면 저녁(18~22시) 50 · 야간(22~05시) 45dB, 그 밖의 지역이면 60 · 55dB
                  {" "}<F f="F-840·605" />
                </td>
                <td>22시부터 스피커 끄기 (권장)</td>
              </tr>
              {mw?.sdot && (
                <tr data-row="sdot">
                  <td>근처 소리 센서 평소 값 — {mw.sdot.place}: {mw.sdot.date} {mw.sdot.eve}, {mw.sdot.night} <Src k="sdot" /> <F f="F-842" /></td>
                  <td className="muted">표시만 — 법정 측정이 아니라 「골목 평소 소리」입니다</td>
                </tr>
              )}
              <tr>
                <td>연기·냄새</td>
                <td>연기가 주택 창 쪽으로 가지 않게 (권장 · 법정 수치 기준 없음) <F f="F-604" /></td>
              </tr>
            </tbody>
          </table>
          <h3>자주 들어오는 민원 (서울 2025) <F f="F-153" /></h3>
          <table className={s.tbl}>
            <tbody>
              {COMPLAINTS.map((c) => (
                <tr key={c.what}><td>{c.what} {c.n}건</td><td>→ {c.todo} <F f={c.f} /></td></tr>
              ))}
            </tbody>
          </table>
          <p className={s.small}>가게·동 단위로 공개된 야장 민원 데이터는 없어 서울 민원 유형 순위를 씁니다.</p>
        </div>
      </section>

      {/* ③ 가게 앞 배치 */}
      <section className={s.sec} id="layout" aria-label="③ 가게 앞 배치">
        <h2>③ 가게 앞 배치</h2>
        <RoadFront id={shop.id} lon={shop.lon} lat={shop.lat} sp={sp} />
        <div className="row"><Link className="btn ghost" href={`${base}/plan`}>참고 도면 PDF 받기</Link></div>
      </section>

      {/* ④ 영업 참고 데이터 (짧게) */}
      <section className={s.sec} id="ref" aria-label="④ 영업 참고 데이터">
        <h2>④ 영업 참고 데이터 <span className="pill">예시 값 · {MINWON.weather.date}</span> <Src k="asos" /></h2>
        <div className="card">
          <p>
            {MINWON.weather.station} — {MINWON.weather.rows.map((r) => `${r.t} ${r.ta}℃ · 바람 ${r.ws}m/s · 비 ${r.rn}`).join(" / ")}
          </p>
          {mw?.sdot && <p>골목 평소 소리 — {mw.sdot.eve}, {mw.sdot.night}</p>}
          <p className={s.small}>지난 공공 기록으로 보여 주는 예시입니다. 손님 수·매출을 예측하지 않습니다.</p>
        </div>
      </section>

      {/* ⑤ 체크인 + 종료 30분 전 알림 */}
      <section className={s.sec} id="checkin" aria-label="체크인">
        <h2>⑤ 체크인 · 종료 30분 전 알림</h2>
        <div className="card">
          {sp.done === "start" && <p className={s.ok}>✓ 야장 시작을 기록했습니다.</p>}
          {sp.done === "end" && <p className={s.ok}>✓ 정리 완료를 기록했습니다.</p>}
          <form action="/api/checkin" method="post" className="row">
            <input type="hidden" name="shopId" value={shop.id} />
            <input type="hidden" name="back" value="report" />
            <button className="btn go" name="kind" value="start" type="submit">🏮 야장 시작</button>
            <button className="btn ok" name="kind" value="end" type="submit">🧹 정리 완료</button>
          </form>
          {al ? (
            <div className={s.alertCard} data-alert={al.alert}>
              <b>{al.alert} 알림</b> — {al.stop}부터 바깥 영업 금지 (관악구 조례{al.est ? " · 용도지역 추정" : ""}) <span className="pill">무료</span>
              <div className="row">
                <Link className="btn ghost" href={`${base}/report?alert=1#checkin`}>지금 보내 보기</Link>
              </div>
              {sp.alert === "1" && (
                <div className={s.toast} role="status">
                  🔔 야장 길잡이 · {shop.name} — 30분 뒤({al.stop})부터 바깥 영업 금지 시간입니다. 손님 안내와 정리를 시작하세요.
                </div>
              )}
            </div>
          ) : (
            <p className={s.alertCard} data-alert="none">조례 시간 제한 없음 — 알림 없음</p>
          )}
          <p className={s.small}>
            {running ? "지금 「야장 시작」 상태입니다. " : ""}
            사장님이 스스로 남기는 기록입니다. 시연용 화면이라 누구나 누를 수 있습니다.
          </p>
          {recent.length > 0 && (
            <table className={s.tbl}>
              <tbody>
                {recent.map((c) => <tr key={c.id}><td>{fmtTime(c.createdAt)}</td><td>{kindLabel(c.kind)}</td></tr>)}
              </tbody>
            </table>
          )}
          <p><Link href="/gu">구청 화면 보기 →</Link></p>
        </div>
      </section>

      {/* 매일 한 질문 (T-127) */}
      <section className={s.sec} id="today-q" aria-label="오늘의 질문">
        <h2>오늘의 질문</h2>
        <div className="card">
          <p className={s.small}>답변은 우리 가게 보고서와, 가게를 알아볼 수 없게 묶은 동네 통계에 씁니다. 하루에 하나만 묻습니다.</p>
          <p className={s.lead}>{TODAY_Q.q}</p>
          <div className="row">
            {TODAY_Q.opts.map((o) => (
              <Link key={o.k} className={`btn ${sp.qa === o.k ? "go" : "ghost"}`} href={`${base}/report?qa=${o.k}#today-q`}>{o.label}</Link>
            ))}
          </div>
          {(() => {
            const a = TODAY_Q.opts.find((o) => o.k === sp.qa);
            return a ? <p data-qa={a.k}>답하면 내일 — {a.next} <span className="pill">시연용 답 · 저장 안 함</span></p> : null;
          })()}
        </div>
      </section>

      {/* 유료 확장 — 잠긴 칸 */}
      <section className={s.sec} id="paid" aria-label="영업 도우미">
        <div className={`card ${s.locked}`}>
          <h3>🔒 영업 도우미 <span className="pill">유료 · 확장 예정</span></h3>
          <p>골목 손님 흐름 알림 · 4주 기록으로 본 골목 시간대 곡선 · 이번 주 미리보기</p>
          <p className={s.small}>매출·손님 수 예측이 아닙니다. 합법·안전에 관한 내용은 모두 무료입니다.</p>
        </div>
      </section>
    </main>
  );
}
