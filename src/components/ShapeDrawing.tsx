"use client";
// 실제 모양 도면 (T-213) — 북쪽 위. 가게 필지·맞닿은 도로 필지·근처 필지·도시계획 도로를 실제 좌표로,
// 바깥 영업 공간은 가게 앞 경계선(frontOf) 방향으로 깊이 D 만큼. 축척 막대·도로 중심선·남는 폭 표시.
import type { PlanGeo } from "@/lib/roadfront";

type Pt = [number, number];
const n1 = (x: number) => Math.round(x * 10) / 10;
const TA = 1.2, TB = 0.7, TG = 0.9;

export default function ShapeDrawing({ geo, L, D, T, px = 400 }: { geo: PlanGeo; L: number | null; D: number | null; T?: number; px?: number }) {
  const { q, t, n } = geo;
  const at = (u: number, v: number): Pt => [q[0] + t[0] * u + n[0] * v, q[1] + t[1] * u + n[1] * v];
  const span = Math.max((L ?? 6) + 14, geo.W + 14, 26);
  const k = px / span;
  const cx = q[0] + n[0] * (geo.W / 2) * 0.4, cy = q[1] + n[1] * (geo.W / 2) * 0.4;
  const X = (p: Pt) => ((p[0] - cx) * k + px / 2).toFixed(1);
  const Y = (p: Pt) => (px / 2 - (p[1] - cy) * k).toFixed(1);
  const P = (p: Pt) => `${X(p)},${Y(p)}`;
  const path = (r: Pt[], close = true) => `M${r.map(P).join("L")}${close ? "Z" : ""}`;
  const quad = (u0: number, u1: number, v0: number, v1: number) => path([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]);
  const R = geo.W - geo.keep;
  const bandFrom = Math.max(0, (geo.W - geo.keep) / 2);
  const tables: [number, number][] = [];
  if (L && D) {
    const nc = Math.max(0, Math.floor((L + TG) / (TA + TG))), nr = Math.max(0, Math.floor(D / TB)), max = T ?? nc * nr;
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) if (tables.length < max) tables.push([-L / 2 + c * (TA + TG), r * TB]);
  }
  const lbl = (p: Pt, s: string, size = 13, fill = "#1c1d1f", anchor: "middle" | "start" | "end" = "middle") =>
    <text x={X(p)} y={Y(p)} fontSize={size} fontWeight={700} fill={fill} textAnchor={anchor} dominantBaseline="central" stroke="#fff" strokeWidth={3.5} paintOrder="stroke">{s}</text>;
  return (
    <svg className="s3-svg" viewBox={`0 0 ${px} ${px}`} role="img" aria-label={`가게 앞 참고 도면 — 실제 필지 모양, 도로 폭 약 ${n1(geo.W)}m`} data-testid="shape-svg">
      <defs><clipPath id="sd-c"><rect width={px} height={px} /></clipPath>
        <pattern id="sd-h" width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={7} height={7} fill="rgba(110,107,99,.10)" /><line x1={0} y1={0} x2={0} y2={7} stroke="#6e6b63" strokeWidth={1.2} /></pattern></defs>
      <rect width={px} height={px} fill="#fff" />
      <g clipPath="url(#sd-c)">
        <path d={geo.roads.map((r) => path(r)).join("")} fill="#ececec" fillRule="evenodd" stroke="#9a9a9a" strokeWidth={0.8} />
        {geo.neighbors.map((r, i) => <path key={i} d={path(r)} fill="#faf8f2" stroke="#b9b4a8" strokeWidth={0.8} />)}
        {geo.roadParcels.map((r, i) => <path key={i} d={path(r)} fill="none" stroke="#2753b8" strokeDasharray="4 3" strokeWidth={1} />)}
        {geo.own.map((r, i) => <path key={i} d={path(r)} fill="#f4f2ec" stroke="#1c1d1f" strokeWidth={2} />)}
        {R > 0 && <path d={quad(-span, span, bandFrom, bandFrom + geo.keep)} fill="url(#sd-h)" stroke="#6e6b63" strokeDasharray="5 4" />}
        <path d={path([at(-span, geo.W / 2), at(span, geo.W / 2)], false)} stroke="#2753b8" strokeWidth={1.2} strokeDasharray="10 5" fill="none" />
        {geo.hydrants.map((h, i) => <circle key={i} cx={X(h)} cy={Y(h)} r={5 * k} fill="rgba(230,126,34,.15)" stroke="#e67e22" strokeDasharray="4 3" />)}
        {L && D ? <path d={quad(-L / 2, L / 2, 0, D)} fill="rgba(46,160,67,.28)" stroke="#2ea043" strokeWidth={2} data-testid="shape-area" /> : null}
        {tables.map(([u, v], i) => <path key={i} d={quad(u, u + TA, v, v + TB)} fill="#fff" stroke="#1c1d1f" strokeWidth={1} />)}
        {geo.front.map((l, i) => <path key={i} d={path(l, false)} stroke="#c8341e" strokeWidth={3} fill="none" />)}
        {lbl(at(0, -2.2), "가게", 15)}
        {L && D ? lbl(at(0, D + 1.1), `${n1(L)}m × ${n1(D)}m`, 13, "#1a6b2c") : null}
        {lbl(at(-(L ?? 6) / 2 - 3.5, geo.W / 2), "도로 중심선", 11, "#2753b8")}
        {R > 0 && lbl(at((L ?? 6) / 2 + 4, bandFrom + geo.keep / 2), `비워 둘 폭 ${geo.keep}m · 남는 폭 ${n1(R)}m`, 11, "#4a4945")}
        {lbl(at((L ?? 6) / 2 + 4, geo.W + 1), `도로 폭 약 ${n1(geo.W)}m`, 11, "#4a4945")}
      </g>
      <g><line x1={10} y1={px - 12} x2={10 + 5 * k} y2={px - 12} stroke="#1c1d1f" strokeWidth={3} /><text x={10} y={px - 18} fontSize={11}>5m</text></g>
      <g transform={`translate(${px - 18},22)`}><path d="M0,-12 L5,4 L0,0 L-5,4Z" fill="#1c1d1f" /><text y={16} fontSize={10} textAnchor="middle">북</text></g>
    </svg>
  );
}
