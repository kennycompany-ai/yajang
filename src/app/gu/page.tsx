// 자치구 화면 (5.4판 §5 · 시연 6장 흐름, T-159 §7 정신 — 결론 먼저·표는 접기·숫자 한 줄)
// 흐름: 결론 → ① 판정 지도(그 가게 강조) → ② 판정 근거(용도지역 → 조례 조문 → 금지 시간) → ③ 23→24시 시뮬레이터 → ④ 신고 전환 현황 → 원본 대조(계획)
// ?shop={id} 로 들어오면 그 가게를 강조한다. 없으면 시연 가게(명문삼겹살).
import Link from "next/link";
import ShopMap from "@/components/ShopMap";
import Sources from "@/components/Sources";
import { sadangNow } from "@/lib/citydata";
import { prisma } from "@/lib/prisma";
import { convertedShops, kindLabel, PUBLISH_MIN } from "@/lib/report";
import { byId, data, mapPoints, shops, STATUS, unknownReason, verdict } from "@/lib/shops";
import { fmtTime, recentSince } from "@/lib/time";
import s from "./gu.module.css";

export const dynamic = "force-dynamic";

const DEMO = [
  { id: "3200000-101-2012-00235", n: "명문삼겹살" },
  { id: "3200000-101-2001-11507", n: "알쌈생골뱅이" },
  { id: "3200000-101-2005-00498", n: "복돈이부추삼겹살" },
];

/** 조례 제5조 — 판정에 해당하는 호 */
function ruleLine(st: string): { art: string; text: string } | null {
  if (st === "limit23" || st === "limit23est") return { art: "관악구 조례 제5조 제1호", text: "일반주거지역: 23:00부터 다음날 07:00까지" };
  if (st === "limit22") return { art: "관악구 조례 제5조 제2호", text: "전용주거지역: 22:00부터 다음날 06:00까지" };
  if (st === "free") return { art: "관악구 조례 제5조", text: "금지 지역(일반·전용주거)에 해당하지 않음" };
  return null;
}

export default async function GuPage({ searchParams }: { searchParams: Promise<{ sim?: string; shop?: string }> }) {
  const { sim, shop: shopQ } = await searchParams;
  const simOn = sim === "1";
  const sel = byId.get(shopQ ?? "") ?? byId.get(DEMO[0].id)!;
  const [now, checkins, yesRows] = await Promise.all([
    sadangNow(),
    prisma.checkin.findMany({ where: { createdAt: { gte: recentSince() } }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.checkin.findMany({
      where: { kind: { in: ["yes_filed", "yes_unfiled"] } },
      orderBy: { createdAt: "asc" }, select: { shopId: true, kind: true },
    }),
  ]);
  const c = data.counts;
  const affected = shops.filter((x) => x.st === "limit23");
  const unclear = shops.filter((x) => x.st === "unknown" || x.st === "limit23est");
  const checkedIds = [...new Set(checkins.filter((x) => x.kind === "start" || x.kind === "end").map((x) => x.shopId))];
  const sp = data.spop.hourly;

  // 신고 전환 현황 — 남현동 묶음
  const conv = convertedShops(yesRows.filter((r) => byId.has(r.shopId)));
  const lastYes = new Map<string, string>();
  for (const r of yesRows) if (byId.has(r.shopId)) lastYes.set(r.shopId, r.kind);
  const nFiled = [...lastYes.values()].filter((k) => k === "yes_filed").length;
  const nUnfiled = lastYes.size - nFiled;
  const pub = (n: number) => (n >= PUBLISH_MIN ? `${n}곳` : `공개 기준 미달(${PUBLISH_MIN}곳 미만)`);

  const v = verdict(sel);
  const rule = ruleLine(sel.st);
  const selYes = lastYes.get(sel.id);
  const selUrl = (id: string) => `/gu?shop=${encodeURIComponent(id)}${simOn ? "&sim=1" : ""}`;

  return (
    <main className="wrap">
      <h1>달빛야장 상권 점검 — 예시: 사당오락 (관악구 남현동)</h1>
      <p className={s.concl}>
        영업 음식점 <b>{data.total}곳</b> 중 <b className={s.red}>{c.limit23}곳</b>은 밤 11시부터 바깥 영업 금지 자리입니다.
      </p>

      <div className="grid2">
        <div className="card"><div className="muted">영업 중 일반음식점</div><div className="stat">{data.total}</div></div>
        <div className="card"><div className="muted">23시부터 금지 자리</div><div className="stat">{c.limit23}</div><div className="muted">일반주거지역</div></div>
        <div className="card"><div className="muted">조례상 시간 제한 없음</div><div className="stat">{c.free}</div><div className="muted">상업·준주거</div></div>
        {(c.unknown ?? 0) + (c.limit23est ?? 0) > 0 && <div className="card"><div className="muted">확인 필요</div><div className="stat">{(c.unknown ?? 0) + (c.limit23est ?? 0)}</div><div className="muted">용도지역 못 받음</div></div>}
      </div>

      {/* ① 판정 지도 — 그 가게 강조 */}
      <h2 className={s.h2}><span className={s.no}>1</span> 판정 지도 {simOn && "— 23→24시 완화 가정"}</h2>
      <div className={s.pick} aria-label="가게 고르기">
        <span className="muted">가게:</span>
        {DEMO.map((d) => (
          <Link key={d.id} href={selUrl(d.id)} className={d.id === sel.id ? s.on : s.off} aria-current={d.id === sel.id ? "true" : undefined}>{d.n}</Link>
        ))}
      </div>
      <div className="legend">
        {(["limit23", "free", "limit23est", "unknown"] as const).map((k) => (
          <span key={k}>{STATUS[k].short}</span>
        ))}
        <span>(검은 테두리 = 최근 24시간 체크인)</span>
      </div>
      <ShopMap
        points={mapPoints()}
        center={simOn ? [37.4766, 126.9806] : [sel.lat, sel.lon]}
        zoom={simOn ? 16 : 17}
        focus={simOn ? affected.map((x) => x.id) : [sel.id]}
        dim={simOn}
        checked={checkedIds}
      />

      {/* ② 판정 근거 한 장면 */}
      <h2 className={s.h2}><span className={s.no}>2</span> 판정 근거 — {sel.name}</h2>
      <div className="card" id="basis" data-shop={sel.id}>
        <ol className={s.chain}>
          <li><span className="muted">가게 자리 용도지역</span><b>{sel.zones.length ? sel.zones.join(" · ") : "확인 필요"}</b></li>
          <li><span className="muted">{rule ? rule.art : "조례"}</span><b>{rule ? rule.text : unknownReason(sel)}</b></li>
          <li><span className="muted">판정</span><b className={sel.st === "free" ? s.green : s.red}>{v.head}</b></li>
        </ol>
        <p className="muted">
          사장님 체크: {selYes ? kindLabel(selYes) : "아직 없음"} · <Link href={`/shop/${encodeURIComponent(sel.id)}`}>이 가게 사장님 화면</Link> · <Link href="/gu/rules">조례 → 규칙 확인</Link>
        </p>
        <details>
          <summary>관악구 조례 조문 원문</summary>
          <div className="quote">{data.ordin.art5}</div>
          <div className="quote">{data.ordin.art4}</div>
          <p className="muted"><a href={data.ordin.url} target="_blank" rel="noreferrer">{data.ordin.name}</a> ({data.ordin.no}, {data.ordin.promulgated})</p>
        </details>
      </div>

      {/* ③ 영업 금지 시각 바꿔 보기 (시뮬레이터) */}
      <h2 className={s.h2} id="sim"><span className={s.no}>3</span> 영업 금지 시각 바꿔 보기 <span className="muted">— 상생특구 옥외영업 시간 연장 검토 예시</span></h2>
      <div className="card">
        <p>조례를 고치기 전에, 금지 시작을 밤 11시 → 밤 12시로 늦추면 몇 곳이 바뀌는지 미리 봅니다(가정).</p>
        {simOn && (
          <>
            <p className={s.big} data-k="sim">남현동 <b>{affected.length}곳</b>이 1시간 더 영업할 수 있게 됩니다</p>
            <details>
              <summary>더 보기 — 바뀌지 않는 곳 · 그 시각 생활인구</summary>
              <p>바뀌지 않는 곳: {c.free}곳 (이미 조례상 시간 제한 없음){(c.limit23est ?? 0) > 0 && ` · 추정 ${c.limit23est}곳 별도`}</p>
              <p>그 시각 남현동 생활인구: 23시 {sp["23"].toLocaleString()}명 · 0시 {sp["00"].toLocaleString()}명</p>
              <p className="muted">서울 열린데이터광장 행정동별 생활인구(내국인), {data.spop.date}(금) 기준. 행정동 전체 추계로, 가게 주변 주민 수나 민원 예측이 아닙니다.</p>
            </details>
          </>
        )}
        <div className="row">
          {simOn ? (
            <Link className="btn ghost" href={selUrl(sel.id).replace("&sim=1", "")}>바꾸기 전으로</Link>
          ) : (
            <Link className="btn go" href={`/gu?shop=${encodeURIComponent(sel.id)}&sim=1#sim`}>밤 12시로 바꿔 보기</Link>
          )}
        </div>
        <p className="muted">가정입니다. 실제 조례가 아니며, 매출·민원 변화를 예측하지 않습니다.</p>
      </div>

      <div className="card">
        <div className="row">
          <b>지금 사당역 인파</b>
          <span className="muted">서울시 실시간 도시데이터 · {now.live ? "방금 조회" : now.note}</span>
        </div>
        <p>{now.min.toLocaleString()}~{now.max.toLocaleString()}명 · {now.lvl}</p>
        <p className="muted">관측 기준 {now.time} · 사당역 일대 지표이며 남현동 가게별 손님 수가 아닙니다.</p>
      </div>

      {/* ④ 신고 전환 현황 */}
      <h2 className={s.h2}><span className={s.no}>4</span> 신고 전환 현황 <span className="muted">— 남현동 묶음</span></h2>
      <div className="card" id="conversion">
        <p className={s.big}>「아직」 → 「신고 했어요」로 바뀐 가게 <b data-k="converted">{pub(conv.size)}</b></p>
        <details>
          <summary>지금 상태별 가게 수</summary>
          <table>
            <tbody>
              <tr><th>지금 「바깥 신고 했어요」</th><td data-k="filed">{pub(nFiled)}</td></tr>
              <tr><th>지금 「아직 신고 안 했어요」</th><td data-k="unfiled">{pub(nUnfiled)}</td></tr>
            </tbody>
          </table>
        </details>
        <p className="muted">사장님이 「야장 해요」를 체크하며 남긴 상태입니다. 가게 5곳 미만 묶음은 숫자를 공개하지 않습니다. (시연 데이터 포함)</p>
      </div>

      <div className="card" id="doc-check">
        <h3>들어온 서류 원본 대조 — 문서확인번호 <span className="pill">계획 · 다음 단계</span></h3>
        <p>사장님이 정부24에 첨부하거나 창구에 가져온 PDF의 문서확인번호(YJ-XXXX-XXXX-XXXX)·QR로 우리가 발급한 원본과 발급일을 열어 종이와 대조합니다.</p>
        <p className="muted">아직 개발 전입니다. 구청 초기에는 무료로 제공할 계획입니다.</p>
      </div>

      <details className="card">
        <summary>최근 24시간 체크인 ({checkins.length}건)</summary>
        <p className="muted">사장님이 스스로 알린 운영 상태와 「야장 해요」 체크입니다. 신고·허가를 증명하지 않습니다. (시연 데이터 포함)</p>
        {checkins.length === 0 ? (
          <p>아직 체크인이 없습니다. <Link href="/">사장님 화면</Link>에서 가게를 골라 보세요.</p>
        ) : (
          <table>
            <thead><tr><th>시각</th><th>가게</th><th>기록</th><th>조례상 금지 시간</th></tr></thead>
            <tbody>
              {checkins.map((x) => {
                const sh = byId.get(x.shopId);
                if (!sh) return null;
                return (
                  <tr key={x.id}>
                    <td>{fmtTime(x.createdAt)}</td>
                    <td><Link href={selUrl(sh.id)}>{sh.name}</Link></td>
                    <td>{kindLabel(x.kind)}</td>
                    <td><span className="pill">{STATUS[sh.st].short}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </details>

      {unclear.length === 0 ? <p className="muted">남현동 {data.total}곳 모두 용도지역 확인됨</p> : (
        <details className="card">
          <summary>확인 필요 {unclear.length}곳 — 숨기지 않고 사유를 보여 줍니다</summary>
          <table>
            <thead><tr><th>가게</th><th>지번</th><th>사유</th></tr></thead>
            <tbody>
              {unclear.map((x) => (
                <tr key={x.id}>
                  <td><Link href={selUrl(x.id)}>{x.name}</Link>{x.st === "limit23est" && <div className="muted">23시 금지로 추정</div>}</td>
                  <td>{x.jibun.replace("서울특별시 관악구 ", "")}</td>
                  <td className="muted">{x.st === "limit23est" ? `용도지역 못 받음 · 주변 구분 「${x.surr}」으로 추정` : unknownReason(x)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}

      <Sources />
    </main>
  );
}
