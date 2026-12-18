"use client";
// ② 도면 그리기 — 브라우저에서 바로 다시 그리는 부분 (T-199)
// 가로·세로·테이블 수를 바꾸면 즉시 다시 그림. 도로 자료가 미덥지 않은 가게(T-193)는 「줄자로 잰 가로·세로」 입력으로 시작해 단순 사각 배치.
// 정한 바깥 면적(가로×세로)은 신청 기록(yj.v1.apply.{id}.area, app apply-store)에 저장 → ④ 신청서가 기본값으로 읽는다.
// 「도면 PDF 받기」 = ② 완료(addApplyFile k:"plan" + setStepDone plan).
import { useEffect, useState } from "react";
import Link from "next/link";
import PlanPrint from "@/components/PlanPrint";
import ShapeDrawing from "@/components/ShapeDrawing";
import MapFocusButton from "./MapFocusButton";
import type { PlanGeo } from "@/lib/roadfront";
import { addApplyFile, readApply, setApplyArea, setStepDone } from "@/lib/apply-store";
import { ensureYajang } from "@/lib/owner-store";

type Pt = [number, number];
export type RoadData = { W: number; keep: number; rings: Pt[][]; front: Pt[][]; hydrants: Pt[] };

const n1 = (x: number) => Math.round(x * 10) / 10;
const num = (v: string, lo: number, hi: number) => { const x = Number(v); return v.trim() !== "" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : null; };
const pyeong = (m2: number) => Math.round(m2 / 3.3058);
const TA = 1.2, TB = 0.7, TG = 0.9; // 2인 테이블(의자 포함) 가로·세로·통로 — 예시값

export default function Step2Client({ shopId, road, why, name = "", addr = "", geo = null, lon, lat }: {
  shopId: string; road: RoadData | null; why: string | null; name?: string; addr?: string; geo?: PlanGeo | null; lon?: number; lat?: number;
}) {
  // 도로 자료가 있으면 남는 폭(맞은편과 반씩)을 세로 기본값으로
  const dDefault = road ? Math.max(0, Math.min(2, (road.W - road.keep) / 2)) : 0;
  const [Ls, setL] = useState(road ? "6" : "");
  const [Ds, setD] = useState(road && dDefault >= 0.5 ? String(n1(dDefault)) : "");
  const [Ts, setT] = useState("");
  const L = num(Ls, 0.5, 30), D = num(Ds, 0.3, 10);
  const fitN = L && D ? Math.max(0, Math.floor((L + TG) / (TA + TG))) * Math.max(0, Math.floor(D / TB)) : 0;
  const T = Ts ? Math.max(0, Math.min(fitN, Math.round(Number(Ts) || 0))) : fitN;
  const area = L && D ? n1(L * D) : null;
  const enc = encodeURIComponent(shopId);
  // 정한 면적 저장 (0.6초 쉬면)
  useEffect(() => {
    if (!area) return;
    const t = setTimeout(() => setApplyArea(shopId, area), 600);
    return () => clearTimeout(t);
  }, [shopId, area]);
  // 처음 열 때 전에 정한 면적이 있으면 세로를 거기에 맞춰 둔다
  useEffect(() => {
    // 전에 정한 면적이 있으면 그 값이 다시 나오게 세로를 맞춘다(기본값 1.4 로 덮어써 8.1 → 8.4 가 되던 문제 — T-223)
    const prev = readApply(shopId).area;
    if (prev && L) setD(String(Math.round((prev / L) * 100) / 100));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const planHref = area ? `/shop/${enc}/plan?rf_L=${L}&rf_D=${D}&print=1` : "#";
  const onPdf = (e: React.MouseEvent) => {
    if (!area) { e.preventDefault(); return; }
    setApplyArea(shopId, area);
    ensureYajang(shopId); // 도면을 저장하면 야장 해요 — 지도에 주황 구역
    addApplyFile(shopId, { k: "plan", label: "참고 도면 PDF", href: planHref.replace("&print=1", "") });
    setStepDone(shopId, "plan", true);
  };

  return (
    <div className="s3" data-testid="step2">
      
      <section className="s3-card" aria-labelledby="s3-plan">
        <h3 id="s3-plan" className="s3-h">가게 앞 참고 도면</h3>
        <p className="s3-note-s">도로 허가(도로점용) 신청에 붙이는 설계도면의 바탕이에요. 줄자로 재서 숫자를 고치면 바로 다시 그려요.</p>
        {!road && <p className="s3-note" data-testid="s3-manual">줄자로 잰 가로·세로를 넣으면 도면을 그려 드려요{why ? <span className="s3-why"> — {why}</span> : null}</p>}
        <div className="s3-inputs">
          <label>가로(가게 앞 길이)<span><input inputMode="decimal" value={Ls} onChange={(e) => setL(e.target.value)} placeholder="예: 6" aria-label="가로 m" /> m</span></label>
          <label>세로(깊이)<span><input inputMode="decimal" value={Ds} onChange={(e) => setD(e.target.value)} placeholder="예: 1.5" aria-label="세로 m" /> m</span></label>
          <label>테이블 수<span><input inputMode="numeric" value={Ts} onChange={(e) => setT(e.target.value)} placeholder={L && D ? `최대 ${fitN}` : "-"} aria-label="테이블 수" /> 개</span></label>
        </div>
        {geo ? <ShapeDrawing geo={geo} L={L} D={D} T={T} /> : <Drawing road={road} L={L} D={D} T={T} />}
        {!geo && <p className="s3-warn" data-testid="no-shape">모양 자료 없음 — 입력값으로 그림</p>}
        <PlanPrint shopId={shopId} name={name} addr={addr} area={area} scale="A4 인쇄 기준 1,200분의 1 이상"
          center={road && D ? `중심선 → 가게 앞 경계 약 ${n1(road.W / 2)}m · 중심선 → 바깥 자리 끝 약 ${n1(Math.max(0, road.W / 2 - D))}m (실측 ____ m)` : "실측해서 적으세요 ______ m"}>
          {geo ? <ShapeDrawing geo={geo} L={L} D={D} T={T} /> : <Drawing road={road} L={L} D={D} T={T} />}
        </PlanPrint>
        {area ? <p className="s3-sum" data-testid="s3-area">바깥 면적 <b>{area}㎡</b> · 약 {pyeong(area)}평 · 테이블 {T}개(예시)</p> : <p className="s3-sum muted">가로·세로를 넣으면 면적과 배치가 나와요</p>}
        {area && <p className="s3-saved" data-testid="s2-saved">✓ 바깥 면적 {area}㎡ 를 ④ 신청서에 넣어 둘게요</p>}
        <p className="s3-warn">예시 도면이에요. 실제 범위는 구청 허가로 정해져요 — 실측 후 고쳐 내세요.</p>
        {area && lon != null && lat != null && <MapFocusButton shopId={shopId} lon={lon} lat={lat} />}
        <Link className="s3-btn" href={planHref} aria-disabled={!area} onClick={onPdf} target="_blank" data-testid="s3-plan-pdf">도면 PDF 받기</Link>
      </section>

    </div>
  );
}

/** 도면 — 도로 자료가 있으면 실제 도로 모양 위에, 없으면 가게·바깥 자리 단순 사각 배치 */
function Drawing({ road, L, D, T }: { road: RoadData | null; L: number | null; D: number | null; T: number }) {
  const span = Math.max((L ?? 6) + 6, road ? road.W + 4 : 8, 10);
  const PX = 360, k = PX / span;
  const u0 = -span / 2, v0 = -3;
  const X = (u: number) => (u - u0) * k, Y = (v: number) => (v - v0) * k;
  const H = Math.round((Math.max(road ? road.W : (D ?? 2), D ?? 0) + 5) * k);
  const P = (p: Pt) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`;
  const tables: [number, number][] = [];
  if (L && D) {
    const nc = Math.max(0, Math.floor((L + TG) / (TA + TG))), nr = Math.max(0, Math.floor(D / TB));
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) if (tables.length < T) tables.push([-L / 2 + c * (TA + TG), r * TB]);
  }
  return (
    <svg className="s3-svg" viewBox={`0 0 ${PX} ${H}`} role="img" aria-label="가게 앞 참고 도면" data-testid="s3-svg">
      <rect width={PX} height={H} fill="#fff" />
      {road && <path d={road.rings.map((r) => `M${r.map(P).join("L")}Z`).join("")} fill="#ececec" fillRule="evenodd" stroke="#8a8a8a" strokeWidth={0.8} />}
      {road && road.W - road.keep > 0 && (
        <rect x={0} y={Y((road.W - road.keep) / 2)} width={PX} height={road.keep * k} fill="rgba(110,107,99,.14)" stroke="#6e6b63" strokeDasharray="5 4" />
      )}
      <rect x={X(-(L ?? 6) / 2)} y={Y(-2.6)} width={(L ?? 6) * k} height={2.4 * k} fill="#f4f2ec" stroke="#1c1d1f" strokeWidth={1.5} />
      <text x={X(0)} y={Y(-1.4)} textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={700}>가게</text>
      {road?.front.map((l, i) => <path key={i} d={`M${l.map(P).join("L")}`} fill="none" stroke="#c8341e" strokeWidth={3} />)}
      {road?.hydrants.map((h, i) => <circle key={i} cx={X(h[0])} cy={Y(h[1])} r={5 * k} fill="rgba(230,126,34,.15)" stroke="#e67e22" strokeDasharray="4 3" />)}
      {L && D && <rect x={X(-L / 2)} y={Y(0)} width={L * k} height={D * k} fill="rgba(46,160,67,.25)" stroke="#2ea043" strokeWidth={2} />}
      {tables.map(([u, v], i) => <rect key={i} x={X(u)} y={Y(v)} width={TA * k} height={TB * k} fill="#fff" stroke="#1c1d1f" />)}
      {L && D && <text x={X(0)} y={Y(D) + 16} textAnchor="middle" fontSize={14} fontWeight={700} fill="#1a6b2c">{n1(L)}m × {n1(D)}m</text>}
      {road && <text x={PX - 8} y={Y(road.W / 2)} textAnchor="end" fontSize={13} fill="#4a4945">도로 폭 약 {road.W}m</text>}
      <text x={8} y={H - 8} fontSize={12} fill="#6e6b63">실측 후 확인 필요</text>
    </svg>
  );
}
