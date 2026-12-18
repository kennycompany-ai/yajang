// 가게 앞 바깥 자리 — 도로 모양·가게 앞 폭·비워 둘 띠·설치 검토 구역·예시 테이블 배치 (T-143, 기획 T-141·T-142)
// 서버 컴포넌트 — 사장님이 가로·세로·테이블 크기를 바꾸면 GET 폼으로 다시 계산한다.
import { frontCheck, fromUV, frontOf, HYD_R, KEEP, layout, PER_PERSON, ROADFRONT_SRC, toUV, type Front, type Pt } from "@/lib/roadfront";
import Link from "next/link";
import Src from "@/components/Src";
import s from "./roadfront.module.css";

export type RFParams = Partial<Record<"rf_L" | "rf_D" | "rf_a" | "rf_b" | "rf_g" | "rf_s" | "rf_share", string>>;

const cache = new Map<string, Front | null>();
function frontCached(id: string, lon: number, lat: number) {
  if (!cache.has(id)) cache.set(id, frontOf(lon, lat));
  return cache.get(id)!;
}

/** 가게 앞 도로 폭(계획도로 중앙값) — 가게 화면 카드 제목용. 도로를 못 찾으면 null */
export function frontWidth(id: string, lon: number, lat: number): number | null {
  const f = frontCached(id, lon, lat);
  return f && frontCheck(f).ok ? f.width.med : null; // T-193 안전장치
}

function num(v: string | undefined, def: number, lo: number, hi: number) {
  const x = Number(v);
  return v != null && v !== "" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : def;
}
const f1 = (x: number) => (Math.round(x * 10) / 10).toString();
const f2 = (x: number) => (Math.round(x * 100) / 100).toString();

/** 미터 좌표 → SVG (북쪽 위) */
function view(cx: number, cy: number, span: number, px: number) {
  const k = px / span;
  const P = (p: Pt) => `${((p[0] - cx) * k + px / 2).toFixed(1)},${(px / 2 - (p[1] - cy) * k).toFixed(1)}`;
  return { k, P, path: (pts: Pt[], close = true) => `M${pts.map(P).join("L")}${close ? "Z" : ""}` };
}

export default function RoadFront({ id, lon, lat, sp }: { id: string; lon: number; lat: number; sp: RFParams }) {
  const f0 = frontCached(id, lon, lat);
  const chk = frontCheck(f0);
  if (!chk.ok && f0) {
    return (
      <section className="card" id="front" data-testid="rf-unsure">
        <h2 className={s.h}>가게 앞 바깥 자리</h2>
        <p>가게 앞 도로 정보가 없어요 — 줄자로 재 보시고 구청에 확인하세요 <Src k="upis_road" calc={`${chk.why}. 도시계획 도로 자료에 없는 골목이면 엉뚱한 도로를 잡을 수 있어 그림·예시 배치를 그리지 않아요`} /></p>
      </section>
    );
  }
  const f = f0;
  if (!f) {
    return (
      <section className="card" id="front">
        <h2 className={s.h}>가게 앞 바깥 자리</h2>
        <p>이 가게 근처 40m 안에서 도시계획 도로를 찾지 못했습니다. 계획도로가 아닌 골목은 자료에 없습니다 — 가게 앞 폭을 직접 재 보는 걸 고려해 보세요.</p>
      </section>
    );
  }
  const L = num(sp.rf_L, 6, 1, 30);
  const a = num(sp.rf_a, 1.2, 0.3, 5);
  const b = num(sp.rf_b, 0.7, 0.3, 5);
  const g = num(sp.rf_g, 0.91, 0, 5);
  const seats = Math.round(num(sp.rf_s, 2, 1, 12));
  const share = sp.rf_share !== "no";
  const Din = sp.rf_D ? num(sp.rf_D, 0, 0.1, 20) : undefined;
  const hydUV = f.hydrants.map((h) => toUV(f, h));
  const lay = layout({ W: f.width.med, L, D: Din, a, b, g, seats, share }, hydUV);
  const W = f.width.med;

  // ── 그림 1: 반경 30m 도로 모양 ──
  const PX = 360;
  const o = view(0, 0, 60, PX);
  const clipId = `rf-o-${id.replace(/[^a-z0-9]/gi, "")}`;
  // ── 그림 2: 가게 앞 확대 ──
  const span = Math.max(L + 4, W + 4, 12);
  const c = fromUV(f, 0, W / 2);
  const d = view(c[0], c[1], span, PX);
  const rect = (u0: number, u1: number, v0: number, v1: number) => d.path([fromUV(f, u0, v0), fromUV(f, u1, v0), fromUV(f, u1, v1), fromUV(f, u0, v1)]);
  const uA = -L / 2 - 6, uB = L / 2 + 6; // 띠는 전면보다 넓게 그려 「길 전체」로 읽히게
  const clipD = `rf-d-${id.replace(/[^a-z0-9]/gi, "")}`;
  const hatch = `rf-h-${id.replace(/[^a-z0-9]/gi, "")}`;
  const bar = (k: number, m: number) => (
    <g>
      <line x1={12} y1={PX - 14} x2={12 + m * k} y2={PX - 14} stroke="#1c1d1f" strokeWidth={2} />
      <text x={12} y={PX - 20} fontSize={11}>{m}m</text>
    </g>
  );
  const north = (
    <g transform={`translate(${PX - 18},22)`}>
      <path d="M0,-12 L5,4 L0,0 L-5,4Z" fill="#1c1d1f" />
      <text y={16} fontSize={10} textAnchor="middle">북</text>
    </g>
  );

  const noneMsg =
    lay.none === "keep" ? `도로 폭 ${f1(W)}m 에서 비워 둘 ${KEEP}m 를 빼면 남는 폭이 없습니다.`
    : lay.none === "depth" ? `도로 폭 ${f1(W)}m − 비워 둘 ${KEEP}m = ${f1(lay.R)}m${share ? ` · 맞은편과 반씩이면 ${f2(lay.Dmax)}m` : ""} — 테이블 깊이 ${f2(b)}m 가 들어가지 않습니다.`
    : lay.none === "fit" ? "입력하신 테이블이 설치 검토 구역에 들어가지 않습니다. 더 작은 테이블을 고려해 보세요." : "";

  return (
    <section className="card" id="front">
      <h2 className={s.h}>가게 앞 바깥 자리</h2>
      <p className={s.kpi}>
        가게 앞 도로 폭 <b>약 {f1(W)}m</b> <span className="muted">(범위 {f1(f.width.min)}~{f1(f.width.max)}m · 도시계획 도로 기준)</span>
        <Src k="upis_road" calc={`가게 쪽 도로 경계를 따라 ±5m 안 0.5m 간격 ${f.width.n}곳에서 도로를 가로지르는 가장 짧은 선의 길이 → 중앙값`} />
      </p>
      <p className="muted">
        가게 위치에서 가장 가까운 도로 경계(빨간 선)를 가게 전면으로 보았습니다 · 가게→경계 {f1(f.dist)}m · 도형: {f.nm}
        {f.dist > 10 ? " · 경계가 멀어 이 도로가 가게 앞 도로인지 확실하지 않습니다" : ""}
      </p>

      {lay.none && (
        <div className={s.none} data-testid="rf-none">
          <b>평소엔 펼 공간 없음 — 차량통제 행사·구청 예외일 때만, 구청 확인</b>
          <p>{noneMsg}</p>
        </div>
      )}

      <div className={s.figs}>
        <figure className={s.fig}>
          <svg viewBox={`0 0 ${PX} ${PX}`} role="img" aria-label={`가게 주변 반경 30m 도로 모양, 가게 앞 도로 폭 약 ${f1(W)}m`}>
            <defs><clipPath id={clipId}><rect width={PX} height={PX} /></clipPath></defs>
            <rect width={PX} height={PX} fill="#fff" />
            <g clipPath={`url(#${clipId})`}>
              <path d={f.roads.map((r) => o.path(r)).join("")} fill="#d6d6d6" fillRule="evenodd" stroke="#8a8a8a" strokeWidth={0.6} />
              {f.hydrants.map((h, i) => (
                <g key={i}>
                  <circle cx={o.P(h).split(",")[0]} cy={o.P(h).split(",")[1]} r={HYD_R * o.k} fill="rgba(230,126,34,.25)" stroke="#e67e22" />
                  <circle cx={o.P(h).split(",")[0]} cy={o.P(h).split(",")[1]} r={3} fill="#e67e22" />
                </g>
              ))}
              {f.front.map((ln, i) => <path key={i} d={o.path(ln, false)} fill="none" stroke="#c8341e" strokeWidth={4} />)}
              <circle cx={PX / 2} cy={PX / 2} r={6} fill="#c8341e" stroke="#fff" strokeWidth={2} />
            </g>
            {bar(o.k, 10)}
            {north}
          </svg>
          <figcaption>반경 30m · 회색 = 도시계획 도로 · 빨간 선 = 가게 전면(가장 가까운 도로 경계) · 빨간 점 = 가게{f.hydrants.length ? " · 주황 = 소화전" : ""}</figcaption>
        </figure>

        <figure className={s.fig}>
          <svg viewBox={`0 0 ${PX} ${PX}`} role="img" aria-label="가게 앞 확대 — 비워 둘 띠, 설치 검토 구역, 예시 테이블">
            <defs>
              <clipPath id={clipD}><rect width={PX} height={PX} /></clipPath>
              <pattern id={hatch} width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width={8} height={8} fill="rgba(110,107,99,.12)" />
                <line x1={0} y1={0} x2={0} y2={8} stroke="#6e6b63" strokeWidth={2} />
              </pattern>
            </defs>
            <rect width={PX} height={PX} fill="#fff" />
            <g clipPath={`url(#${clipD})`}>
              <path d={f.roads.map((r) => d.path(r)).join("")} fill="#e4e4e4" fillRule="evenodd" stroke="#8a8a8a" strokeWidth={0.8} />
              {lay.band[1] > lay.band[0] && <path d={rect(uA, uB, lay.band[0], lay.band[1])} fill={`url(#${hatch})`} stroke="#6e6b63" strokeDasharray="4 3" />}
              {share && !lay.none && <path d={rect(-L / 2, L / 2, lay.band[1], W)} fill="none" stroke="#9aa39a" strokeDasharray="3 3" />}
              {lay.D > 0 && <path d={rect(-L / 2, L / 2, 0, lay.D)} fill="rgba(46,160,67,.28)" stroke="#2ea043" strokeWidth={1.5} />}
              {f.hydrants.map((h, i) => {
                const [x, y] = d.P(h).split(",");
                return <g key={i}><circle cx={x} cy={y} r={HYD_R * d.k} fill="rgba(230,126,34,.22)" stroke="#e67e22" strokeDasharray="5 3" /><circle cx={x} cy={y} r={4} fill="#e67e22" /></g>;
              })}
              {lay.tables.filter((t) => t.ok).map((t, i) => (
                <g key={i} data-testid="rf-table">
                  <path d={rect(t.u, t.u + a, t.v, t.v + b)} fill="#fff" stroke="#1c1d1f" strokeWidth={1.2} />
                  {(() => { const [x, y] = d.P(fromUV(f, t.u + a / 2, t.v + b / 2)).split(","); return <text x={x} y={y} fontSize={11} textAnchor="middle" dominantBaseline="central">{seats}</text>; })()}
                </g>
              ))}
              {f.front.map((ln, i) => <path key={i} d={d.path(ln, false)} fill="none" stroke="#c8341e" strokeWidth={4} />)}
              {(() => { const [x, y] = d.P([0, 0]).split(","); return <circle cx={x} cy={y} r={6} fill="#c8341e" stroke="#fff" strokeWidth={2} />; })()}
            </g>
            {bar(d.k, span > 16 ? 5 : 2)}
            {north}
          </svg>
          <figcaption>
            가게 앞 확대 · <span className={s.kH}>빗금</span> 지나다니는 사람·차 몫 {KEEP}m(가이드라인 안) · <span className={s.kG}>녹색</span> 설치를 검토할 수 있는 구역(예시)
            {f.hydrants.length ? <> · <span className={s.kO}>주황</span> 구청 확인 필요(소화전 — 거리 기준은 법에 숫자가 없어요)<Src k="fire_hydrant" /></> : null}
          </figcaption>
        </figure>
      </div>

      <table className={s.calc}>
        <tbody>
          <tr><th>도로 종류</th><td>보도 정보가 없어 <b>차와 사람이 같이 다니는 골목</b>으로 보고, 가운데 {KEEP}m 를 비워 둡니다 — 서울시 옥외영업장 도로점용 가이드라인(안) 기준 (도로 종류는 사장님 확인 필요)</td></tr>
          <tr><th>남는 폭</th><td>{f1(W)}m − {KEEP}m = <b>{f1(lay.R)}m</b>
            <Src k={[]} calc={`도로 폭 − ${KEEP}m. 보·차도 혼용 골목은 ${KEEP}m 를 비워 둔다 — 서울특별시 옥외영업장 도로점용 가이드라인(행정예고안). 맞은편과 나누는 기준은 법·지침에 없음(가정)`} />{share ? ` · 맞은편 가게와 반씩 나눈다면(가정) 한쪽 ${f2(lay.Dmax)}m` : " · 맞은편에 가게가 없다고 보면 전부"}</td></tr>
          {!lay.none && <>
            <tr><th>설치 검토 구역</th><td>가로 {f1(L)}m × 세로 {f2(lay.D)}m = <b>{f1(lay.area)}㎡</b>{lay.clipped ? ` (입력한 세로가 남는 폭보다 커서 ${f2(lay.Dmax)}m 로 줄임)` : ""}</td></tr>
            <tr><th>예시 배치</th><td>테이블 {lay.tables.filter((t) => t.ok).length}개 · <b>{lay.seatsShown}석</b> <span className="muted">(참고 상한 1인당 {PER_PERSON}㎡ → {lay.cap}명 · 법정 기준 아님)</span>
              <Src k={[]} calc={`한 줄 테이블 수 = ⌊(가로 + 통로) ÷ (테이블 가로 + 통로)⌋, 줄 수 = ⌊세로 ÷ 테이블 세로⌋, 참고 상한 = ⌊면적 ÷ ${PER_PERSON}㎡⌋ (법정 기준 아님 — 미국 기준 참고)`} />
              {lay.dense ? " — 상한에 맞춰 줄였습니다. 너무 빽빽할 수 있어요" : ""}
              {lay.tables.some((t) => t.why === "hydrant") ? " · 소화전 주변 칸은 비웠습니다(구청 확인)" : ""}</td></tr>
          </>}
        </tbody>
      </table>

      <form method="get" action={`/shop/${encodeURIComponent(id)}#front`} className={s.form}>
        <p className="muted">숫자는 예시입니다. 우리 가게에 맞게 바꾸면 다시 계산합니다.</p>
        <label>가로(전면 길이) m<input name="rf_L" type="number" step="0.1" min="1" max="30" defaultValue={f1(L)} /></label>
        <label>세로(깊이) m<input name="rf_D" type="number" step="0.05" min="0.1" max="20" defaultValue={Din != null ? f2(Din) : ""} placeholder={`최대 ${f2(lay.Dmax)}`} /></label>
        <label>테이블 가로 m<input name="rf_a" type="number" step="0.05" min="0.3" max="5" defaultValue={f2(a)} /></label>
        <label>테이블 세로 m<input name="rf_b" type="number" step="0.05" min="0.3" max="5" defaultValue={f2(b)} /></label>
        <label>테이블 사이 통로 m<input name="rf_g" type="number" step="0.01" min="0" max="5" defaultValue={f2(g)} /></label>
        <label>테이블당 의자<input name="rf_s" type="number" step="1" min="1" max="12" defaultValue={seats} /></label>
        <label>맞은편
          <select name="rf_share" defaultValue={share ? "yes" : "no"}>
            <option value="yes">가게 있음 — 남는 폭 반씩(가정)</option>
            <option value="no">가게 없음·벽</option>
          </select>
        </label>
        <button className="btn" type="submit">다시 계산</button>
      </form>
      <p><Link className="btn" data-testid="rf-plan" href={`/shop/${encodeURIComponent(id)}/plan?${new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string" && e[1] !== ""))}`}>이 값으로 가게 앞 참고 도면 (PDF로 저장)</Link></p>
      <p className="muted">기본값: 2인 테이블 가로 1.2m × 세로 0.7m(의자 포함, 예시) · 통로 0.91m(법정 기준 아님 — 뉴욕 기준 참고) · 가로 6m(예시). 맞은편 가게와 나눠 쓰는 기준은 법·지침에 없어 구청 확인이 필요합니다.</p>

      <div className="warn" data-testid="rf-notice">
        <b>예시 배치 — 허가 범위 아님. 영업장 면적 변경신고·도로점용 허가 범위가 기준입니다.</b>
        <br />도로 폭은 도시계획으로 정한 도로 경계 기준이라 실제 포장 폭과 다를 수 있고, 계획도로가 아닌 골목은 빠져 있습니다 — 실제로 재 보는 걸 고려해 보세요.
      </div>
      <p className="muted">
        출처: {ROADFRONT_SRC.roads} · {ROADFRONT_SRC.hydrants} · 비워 둘 폭: 서울특별시 옥외영업장 도로점용 가이드라인(행정예고안) · 소화전 음영 반경 {HYD_R}m 는 법정 거리가 아닌 참고값(소화전 5m 안 주정차 금지)
      </p>
    </section>
  );
}
