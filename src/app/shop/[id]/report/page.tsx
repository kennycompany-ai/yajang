// 기본 보고서 (무료②) — 「야장 해요」 체크 뒤 사장님 화면 (5.4판 §3·§4, T-161 · T-159 §7 사장님 화면 규격)
// 첫 화면(휴대폰 390px, 스크롤 없이): 단계 표시 · 「사장님, 할 일이 N가지 남았어요」 · 할 일 카드(아이콘·한 줄·전화/서류) · 아래 고정 버튼 1개.
// 표·조문·연락처 전체·배치 지도·날씨는 지우지 않고 「더 보기」 안에 둔다. ?open=legal|minwon|layout|ref 이면 그 칸을 펼친다.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import Src from "@/components/Src";
import RoadFront, { type RFParams } from "../RoadFront";
import { FORMS, LINKS, TEL, telHref, type Tel } from "@/lib/contacts";
import { prisma } from "@/lib/prisma";
import {
  alertOf, COMPLAINTS, CONTACTS, exampleTables, filedOf, KEEP, kindLabel, korTime, MINWON, minwonOf, PACKAGE, PENALTY, TODAY_Q,
} from "@/lib/report";
import { byId } from "@/lib/shops";
import { fmtTime, recentSince } from "@/lib/time";
import s from "./page.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "할 일 — 야장 길잡이", robots: { index: false } };

const F = ({ f }: { f: string }) => <span className={s.f}>[{f}]</span>;

/* 아이콘 — 한 가지 선 굵기(1.75)의 SVG */
const I = {
  road: <><path d="M5 21 9 3M19 21 15 3" /><path d="M12 5v2M12 11v2M12 17v2" /></>,
  doc: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>,
  speaker: <><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="m17 9 4 6M21 9l-4 6" /></>,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  check: <path d="m5 12 5 5L20 7" />,
};
const Icon = ({ k, size = 28 }: { k: keyof typeof I; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{I[k]}</svg>
);

/** 생활어 + 「?」 안의 법률 용어 */
const Term = ({ plain, law }: { plain: string; law: string }) => (
  <span className={s.term}>
    {plain}
    <span className="src-q"><button type="button" aria-label={`법률 용어: ${law}`}>?</button><span className="src-pop" role="tooltip"><span className="src-l">법률 용어: <b>{law}</b></span></span></span>
  </span>
);

const Call = ({ t }: { t: Tel }) => (
  <a className={s.call} href={telHref(t)}><Icon k="phone" size={22} /> 구청에 전화하기</a>
);

type Todo = { k: string; icon: keyof typeof I; title: ReactNode; sub: string; actions: ReactNode };

export default async function ReportPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string; alert?: string; qa?: string; open?: string } & RFParams> }) {
  const { id } = await params;
  const sp = await searchParams;
  const shop = byId.get(decodeURIComponent(id));
  if (!shop) notFound();
  const base = `/shop/${encodeURIComponent(shop.id)}`;
  const rep = `${base}/report`;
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
  const running = filed && recent.find((x) => x.kind === "start" || x.kind === "end")?.kind === "start";
  const mw = minwonOf(shop.id);
  const al = alertOf(shop);
  const tables = exampleTables(shop);
  const open = (k: string) => sp.open === k;
  const anyOpen = sp.open != null || sp.qa != null || Object.keys(sp).some((k) => k.startsWith("rf_"));
  const w22 = MINWON.weather.rows.find((r) => r.t === "22시");

  // 할 일 카드 — 미신고: 허가·신고 / 신고 함: 스피커·알림
  const todos: Todo[] = filed
    ? [
        {
          k: "speaker", icon: "speaker",
          title: "밤 10시부터 스피커 끄기",
          sub: mw ? `앞집이 ${mw.house.d}m 거리예요` : "밤 10시부터 소음 기준이 낮아져요",
          actions: null,
        },
        ...(al ? [{
          k: "alert", icon: "bell" as const,
          title: `${korTime(al.alert)}에 알려 드릴게요`,
          sub: `${korTime(al.stop)}부터 가게 밖 영업이 안 돼요${al.est ? "(추정)" : ""}`,
          actions: <Link className={s.doc} href={`${rep}?alert=1`}>지금 알림 받아 보기</Link>,
        }] : []),
      ]
    : [
        {
          k: "road", icon: "road",
          title: <Term plain="길에 테이블 놓는 허가" law="도로점용허가 (도로법 제61조)" />,
          sub: "신청하면 5일 걸려요",
          actions: <><Call t={TEL.roadNamhyeon} /><a className={s.doc} href={FORMS.road24.pdf} download>신청서 받기</a></>,
        },
        {
          k: "area", icon: "doc",
          title: <Term plain="가게 넓이 바뀐 신고" law="영업장 면적 변경신고 (식품위생법 시행규칙 제43조)" />,
          sub: "바꾼 날부터 7일 안에 해요",
          actions: <><Call t={TEL.hygiene} /><Link className={s.doc} href={`${base}/draft`}>신청서 초안</Link></>,
        },
      ];

  const hero = running
    ? <>영업 중이에요{al && <><br /><span className={s.heroSub}>{korTime(al.alert)}에 정리 알림을 드려요</span></>}</>
    : <>사장님, 할 일이 <em>{todos.length}가지</em> 남았어요</>;
  const step = running || filed ? 4 : 3;
  const STEPS = ["확인", "준비", "신고", "영업"];

  return (
    <main className={`wrap ${s.page}`}>
      <p className={s.back}><Link href={base}>← {shop.name}</Link></p>

      <ol className={s.steps} aria-label={`${STEPS.length}단계 중 ${step}단계`}>
        {STEPS.map((t, i) => (
          <li key={t} data-st={i + 1 < step ? "done" : i + 1 === step ? "now" : "next"} aria-current={i + 1 === step ? "step" : undefined}>
            <span className={s.stepN}>{i + 1 < step ? <Icon k="check" size={16} /> : i + 1}</span>{t}
          </li>
        ))}
      </ol>

      <h1 className={s.hero} data-hero>{hero}</h1>
      {sp.done && sp.done !== "no" && (
        <p className={s.ok} role="status">
          <Icon k="check" size={20} /> {sp.done === "start" ? "영업 시작을 기록했어요" : sp.done === "end" ? "정리 끝을 기록했어요" : "기록했어요"}
        </p>
      )}
      {sp.alert === "1" && al && (
        <p className={s.toast} role="status">
          <Icon k="bell" size={22} /> 야장 길잡이 · {shop.name} — 30분 뒤({korTime(al.stop)})부터 가게 밖 영업이 안 돼요. 손님께 알리고 정리를 시작하세요.
        </p>
      )}

      {!running && (
        <ul className={s.todos} aria-label="할 일">
          {todos.map((t) => (
            <li key={t.k} className={s.todo} data-todo={t.k}>
              <span className={s.ic}><Icon k={t.icon} /></span>
              <div className={s.body}>
                <p className={s.tTitle}>{t.title}</p>
                <p className={s.tSub}>{t.sub}</p>
                {t.actions && <div className={s.acts}>{t.actions}</div>}
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className={s.calm}>참고용이에요. 최종 결정은 구청이 해요.</p>

      {/* 더 보기 — 표·조문·연락처·배치·날씨·기록 */}
      <details className={s.more} open={anyOpen}>
        <summary>더 보기 <span aria-hidden="true">▾</span></summary>

        <div className={s.stateRow}>
          <span>신고 상태: <b>{filed ? "바깥 신고 했어요" : "아직 안 했어요"}</b></span>
          <form action="/api/checkin" method="post" className={s.toggle}>
            <input type="hidden" name="shopId" value={shop.id} />
            <button className={filed ? s.tOff : s.tOn} name="kind" value="yes_unfiled" type="submit">아직 안 했어요</button>
            <button className={filed ? s.tOn : s.tOff} name="kind" value="yes_filed" type="submit">바깥 신고 했어요</button>
          </form>
        </div>

        <details id="legal" className={s.det} open={open("legal")}>
          <summary>신고 절차·서류·비용·연락처</summary>
          {filed && <ul className={s.keep}>{KEEP.map((k) => <li key={k}>{k}</li>)}</ul>}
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

        <details className={s.det}>
          <summary>최근 기록</summary>
          {recent.length > 0 ? (
            <table className={s.tbl}><tbody>{recent.map((c) => <tr key={c.id}><td>{fmtTime(c.createdAt)}</td><td>{kindLabel(c.kind)}</td></tr>)}</tbody></table>
          ) : <p>아직 기록이 없어요.</p>}
          <p><Link href="/gu">구청 화면 보기 →</Link></p>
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
      </details>

      {/* 아래 고정 버튼 1개 */}
      <div className={s.bar}>
        {!filed ? (
          <Link className={s.primary} href={`${base}/draft`} data-primary>신청서 초안 받기</Link>
        ) : (
          <form action="/api/checkin" method="post">
            <input type="hidden" name="shopId" value={shop.id} />
            <input type="hidden" name="back" value="report" />
            {running
              ? <button className={s.primary} name="kind" value="end" type="submit" data-primary>정리 끝났어요</button>
              : <button className={s.primary} name="kind" value="start" type="submit" data-primary>오늘 영업 시작</button>}
          </form>
        )}
      </div>
    </main>
  );
}
