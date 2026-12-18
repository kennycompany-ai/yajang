// 가게 앞 도로 — 도시계획시설(도로) 도형에서 가게 쪽 경계(전면 추정)·도로 폭을 재고, 예시 자리 배치를 계산한다 (T-143)
// 데이터 = src/data/roadfront.json (data-pipeline/build_roadfront.py). 계산 방식 = 기획 T-141 §2, 배치 규칙 = T-142 §1~2.
import raw from "@/data/roadfront.json";

export type Pt = [number, number];
type Data = {
  built_at: string;
  src: { roads: string; hydrants: string };
  areas: string[];
  roads: { nm: string; rings: Pt[][] }[];
  hydrants: Pt[];
};
const DATA = raw as unknown as Data;
export const ROADFRONT_SRC = DATA.src;

/** 혼용 골목에서 비워 둘 폭 — 서울시 옥외영업장 도로점용 가이드라인(행정예고안) 4m */
export const KEEP = 4;
/** 소화전 주변 「구청 확인」 음영 반경 — 법정 거리 아님. 참고: 소화전 5m 이내 주정차 금지(도로교통법 제32조) */
export const HYD_R = 5;
/** 1인당 참고 면적 ㎡ (기획 T-142 F-713) */
export const PER_PERSON = 1.39;

// ── 좌표: 가게 점을 원점으로 한 미터 평면 (반경 수십 m 라 평면 근사로 충분) ──
const M_LAT = 110574;
function toLocal(lon0: number, lat0: number) {
  const mx = 111320 * Math.cos((lat0 * Math.PI) / 180);
  return (p: Pt): Pt => [(p[0] - lon0) * mx, (p[1] - lat0) * M_LAT];
}

const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const add = (a: Pt, b: Pt, k = 1): Pt => [a[0] + b[0] * k, a[1] + b[1] * k];
const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
const len = (a: Pt) => Math.hypot(a[0], a[1]);

function inRing(p: Pt, r: Pt[]) {
  let c = false;
  for (let i = 0; i < r.length - 1; i++) {
    const [x1, y1] = r[i], [x2, y2] = r[i + 1];
    if (y1 > p[1] !== y2 > p[1] && p[0] < ((x2 - x1) * (p[1] - y1)) / (y2 - y1) + x1) c = !c;
  }
  return c;
}

type Feat = { nm: string; rings: Pt[][] };
/** 도형마다 짝홀(구멍 포함) — 도형끼리 겹쳐도 「어느 도로 안」이면 도로 안 */
const inRoad = (p: Pt, fs: Feat[]) => fs.some((f) => f.rings.filter((r) => inRing(p, r)).length % 2 === 1);

/** M 에서 w 방향으로 나가 도로 밖으로 처음 나가는 거리 (겹친 도형의 안쪽 경계는 건너뜀) */
function exitDist(M: Pt, w: Pt, fs: Feat[]): number | null {
  const ts: number[] = [];
  for (const f of fs)
    for (const r of f.rings)
      for (let i = 0; i < r.length - 1; i++) {
        const e = sub(r[i + 1], r[i]);
        const den = w[0] * e[1] - w[1] * e[0];
        if (Math.abs(den) < 1e-12) continue;
        const d = sub(r[i], M);
        const t = (d[0] * e[1] - d[1] * e[0]) / den;
        const u = (d[0] * w[1] - d[1] * w[0]) / den;
        if (t > 1e-9 && u >= 0 && u <= 1) ts.push(t);
      }
  ts.sort((a, b) => a - b);
  for (const t of ts) if (!inRoad(add(M, w, t + 0.02), fs)) return t;
  return null;
}

/** 그 점을 지나는 가장 짧은 가로선 = 그 지점의 도로 전체 폭 */
function chord(M: Pt, fs: Feat[]) {
  let best: number | null = null;
  for (let ang = 0; ang < 180; ang += 3) {
    const t = (ang * Math.PI) / 180;
    const w: Pt = [Math.cos(t), Math.sin(t)];
    const a1 = exitDist(M, w, fs), a2 = exitDist(M, [-w[0], -w[1]], fs);
    if (a1 != null && a2 != null && (best == null || a1 + a2 < best)) best = a1 + a2;
  }
  return best;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const r1 = (x: number) => Math.round(x * 10) / 10;

export type Front = {
  /** 가게 점 → 가장 가까운 도로 경계 (m) */
  dist: number;
  nm: string;
  width: { med: number; min: number; max: number; n: number };
  q: Pt; // 경계 위 가장 가까운 점 (가게 원점 미터 좌표)
  t: Pt; // 경계 방향 (단위)
  n: Pt; // 도로 안쪽 방향 (단위)
  front: Pt[][]; // 전면 추정 경계 (±5m)
  roads: Pt[][]; // 반경 안 도로 링 (그림용)
  hydrants: Pt[]; // 반경 50m 안 소화전
};

/** 가게 경위도 → 가게 앞 도로. 범위 밖이거나 근처(40m)에 도시계획 도로가 없으면 null */
// 계산 결과 메모 (T-204) — 도로 도형 전체를 훑는 계산이라 곳당 0.6~0.8초. 같은 좌표는 한 번만
const FRONT_MEMO = new Map<string, Front | null>();
export function frontOf(lon: number, lat: number): Front | null {
  const key = `${lon.toFixed(7)},${lat.toFixed(7)}`;
  if (FRONT_MEMO.has(key)) return FRONT_MEMO.get(key)!;
  const r = frontOfRaw(lon, lat);
  FRONT_MEMO.set(key, r);
  return r;
}
function frontOfRaw(lon: number, lat: number): Front | null {
  const L = toLocal(lon, lat);
  const fs: Feat[] = [];
  for (const f of DATA.roads) {
    const rings: Pt[][] = [];
    for (const r of f.rings) {
      const lr = r.map(L);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of lr) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      if (x0 < 120 && x1 > -120 && y0 < 120 && y1 > -120) rings.push(lr);
    }
    if (rings.length) fs.push({ nm: f.nm, rings });
  }
  if (!fs.length) return null;

  // 가장 가까운 「진짜」 경계 — 한쪽은 도로 안, 반대쪽은 밖이어야 한다 (겹친 도형 안쪽 선 제외)
  const P: Pt = [0, 0];
  const segs: { d: number; q: Pt; fi: number; ri: number; i: number }[] = [];
  fs.forEach((f, fi) => f.rings.forEach((r, ri) => {
    for (let i = 0; i < r.length - 1; i++) {
      const e = sub(r[i + 1], r[i]), L2 = dot(e, e);
      const u = L2 === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(P, r[i]), e) / L2));
      const q = add(r[i], e, u);
      segs.push({ d: len(q), q, fi, ri, i });
    }
  }));
  segs.sort((a, b) => a.d - b.d);
  let pick: (typeof segs)[number] | null = null;
  let tv: Pt = [1, 0], nv: Pt = [0, 1];
  for (const s of segs) {
    if (s.d > 40) break;
    const r = fs[s.fi].rings[s.ri];
    const e = sub(r[s.i + 1], r[s.i]), el = len(e);
    if (el < 1e-6) continue;
    const t: Pt = [e[0] / el, e[1] / el], n: Pt = [-t[1], t[0]];
    const a = inRoad(add(s.q, n, 0.3), fs), b = inRoad(add(s.q, n, -0.3), fs);
    if (a === b) continue;
    pick = s; tv = t; nv = a ? n : [-n[0], -n[1]];
    break;
  }
  if (!pick) return null;

  // 가게 쪽 경계를 따라 ±5m, 0.5m 간격 — 점마다 도로 안쪽 0.3m 에서 가장 짧은 가로선 (T-141 §2)
  // 「경계를 따라」 = 링 위 거리로 ±5m (좁은 골목에서 맞은편 경계가 직선 5m 안에 들어와도 빼기 위해)
  const R = fs[pick.fi].rings[pick.ri];
  const cum: number[] = [0];
  for (let j = 0; j < R.length - 1; j++) cum.push(cum[j] + len(sub(R[j + 1], R[j])));
  const per = cum[cum.length - 1];
  const q0 = cum[pick.i] + len(sub(pick.q, R[pick.i]));
  const along = (j: number, s: number) => { const dd = Math.abs(cum[j] + s - q0); return Math.min(dd, per - dd); };
  const samples: number[] = [];
  const front: Pt[][] = [];
  for (let j = 0; j < R.length - 1; j++) {
    const a = R[j], b = R[j + 1], e = sub(b, a), Ls = len(e);
    if (Ls < 1e-6) continue;
    const t: Pt = [e[0] / Ls, e[1] / Ls], n: Pt = [-t[1], t[0]];
    const line: Pt[] = [];
    for (let s = 0; s <= Ls; s += 0.5) {
      const pt = add(a, t, s);
      if (along(j, s) > 5) { if (line.length > 1) front.push(line.splice(0)); else line.length = 0; continue; }
      line.push(pt);
      if (s < 0.3 || Ls - s < 0.3) continue;
      for (const sg of [1, -1]) {
        const M = add(pt, n, 0.3 * sg);
        if (!inRoad(M, fs)) continue;
        const c = chord(M, fs);
        if (c != null) samples.push(c);
        break;
      }
    }
    if (line.length > 1) front.push(line);
  }
  if (!samples.length) return null;

  const hydrants = DATA.hydrants.map(L).filter((h) => len(h) <= 50);
  return {
    dist: r1(pick.d),
    nm: fs[pick.fi].nm,
    width: { med: r1(median(samples)), min: r1(Math.min(...samples)), max: r1(Math.max(...samples)), n: samples.length },
    q: pick.q, t: tv, n: nv, front,
    roads: fs.flatMap((f) => f.rings),
    hydrants,
  };
}

// ── 예시 배치 (T-142 §1-2·1-3) ─────────────────────────────────────
export type LayoutIn = {
  W: number; // 가게 앞 도로 전체 폭
  L: number; // 전면 길이 (가로)
  D?: number; // 깊이 (세로) — 비우면 계산한 최대
  a: number; // 테이블 자리 가로 (전면 방향, 의자 포함)
  b: number; // 테이블 자리 세로 (깊이 방향)
  g: number; // 테이블 사이 통로
  seats: number; // 테이블당 의자
  share: boolean; // 맞은편에도 가게 — 남는 폭을 반씩 (가정)
};
export type Table = { u: number; v: number; ok: boolean; why?: string };
export type Layout = {
  R: number; // 남는 폭 = W − 4
  Dmax: number; // 한쪽 몫 (깊이 최대)
  D: number; // 쓰는 깊이
  clipped: boolean; // 입력한 깊이가 최대보다 커서 줄임
  area: number;
  n: number; r: number;
  tables: Table[]; // 그려 넣는 테이블 (u: 전면 방향 시작점, v: 깊이 방향 시작점 — 가운데 기준)
  seatsShown: number;
  cap: number; // 참고 상한 ⌊A ÷ 1.39⌋
  dense: boolean; // 상한에 맞춰 줄임
  none: false | "keep" | "depth" | "fit"; // 펼 공간 없음 사유
  band: [number, number]; // 비워 둘 띠 (전면에서 잰 깊이 구간)
};

export function layout(x: LayoutIn, hydrants: Pt[] = []): Layout {
  const R = x.W - KEEP;
  const Dmax = Math.max(0, x.share ? R / 2 : R);
  const D = x.D != null && x.D > 0 ? Math.min(x.D, Dmax) : Dmax;
  const clipped = x.D != null && x.D > Dmax;
  const band: [number, number] = x.share ? [x.W / 2 - KEEP / 2, x.W / 2 + KEEP / 2] : [Math.max(0, R), x.W];
  const area = D * x.L;
  const n = Math.max(0, Math.floor((x.L + x.g) / (x.a + x.g)));
  const r = Math.max(0, Math.floor(D / x.b + 1e-9));
  const cap = Math.floor(area / PER_PERSON + 1e-9);
  const tables: Table[] = [];
  const x0 = -x.L / 2;
  for (let j = 0; j < r; j++)
    for (let i = 0; i < n; i++) {
      const u = x0 + i * (x.a + x.g), v = j * x.b;
      // 소화전 음영과 겹치면 그리지 않는다 (hydrants 는 전면 좌표 u·v 로 받은 값)
      const hit = hydrants.some(([hu, hv]) => {
        const cu = Math.max(u, Math.min(hu, u + x.a)), cv = Math.max(v, Math.min(hv, v + x.b));
        return Math.hypot(hu - cu, hv - cv) < HYD_R;
      });
      tables.push(hit ? { u, v, ok: false, why: "hydrant" } : { u, v, ok: true });
    }
  let okCount = tables.filter((t) => t.ok).length;
  let dense = false;
  const maxTables = Math.floor(cap / Math.max(1, x.seats));
  if (okCount > maxTables) {
    dense = true;
    for (let k = tables.length - 1; k >= 0 && okCount > maxTables; k--)
      if (tables[k].ok) { tables[k] = { ...tables[k], ok: false, why: "cap" }; okCount--; }
  }
  const none: Layout["none"] = R <= 0 ? "keep" : Dmax < x.b ? "depth" : okCount === 0 ? "fit" : false;
  return {
    R: r1(R), Dmax: Math.round(Dmax * 100) / 100, D: Math.round(D * 100) / 100, clipped,
    area: Math.round(area * 10) / 10, n, r,
    tables: none === "keep" || none === "depth" ? [] : tables,
    seatsShown: none ? 0 : okCount * x.seats,
    cap, dense, none, band,
  };
}

/** 미터 좌표 → 전면 좌표 (u: 전면 방향, v: 도로 안쪽 깊이) */
export const toUV = (f: Front, p: Pt): Pt => [dot(sub(p, f.q), f.t), dot(sub(p, f.q), f.n)];
/** 전면 좌표 → 미터 좌표 */
export const fromUV = (f: Front, u: number, v: number): Pt => add(add(f.q, f.t, u), f.n, v);

/** 신고한 바깥 구역(그림용, T-182) — 가게 앞 도로 경계에서 도로 쪽으로 area ㎡ 사각형. 경위도 링 */
/** 바깥 구역 길이(가게 앞 경계 방향, m) — 같은 건물 여러 가게를 나란히 놓을 때 쓴다. 못 그리면 null */
export function zoneLen(lon: number, lat: number, area: number): number | null {
  const f = frontOf(lon, lat);
  if (!f || !(area > 0) || !frontCheck(f).ok) return null;
  const D = Math.max(0.8, Math.min(2, f.width.med - KEEP > 0.8 ? (f.width.med - KEEP) / 2 : 1.2));
  return Math.min(14, area / D);
}

/** shift = 가게 앞 경계를 따라 구역 가운데를 옮기는 거리(m) — 같은 건물 가게끼리 겹치지 않게 */
export function outdoorZone(lon: number, lat: number, area: number, shift = 0): [number, number][] | null {
  const f = frontOf(lon, lat);
  if (!f || !(area > 0) || !frontCheck(f).ok) return null; // T-193 안전장치
  const D = Math.max(0.8, Math.min(2, f.width.med - KEEP > 0.8 ? (f.width.med - KEEP) / 2 : 1.2));
  const Lw = Math.min(14, area / D);
  const mx = 111320 * Math.cos((lat * Math.PI) / 180);
  const ll = (p: Pt): [number, number] => [lon + p[0] / mx, lat + p[1] / M_LAT];
  const P = (u: number, v: number) => ll(add(add(f.q, f.t, u), f.n, v));
  const r = [P(shift - Lw / 2, 0), P(shift + Lw / 2, 0), P(shift + Lw / 2, D), P(shift - Lw / 2, D)];
  return [...r, r[0]];
}

/** 여러 가게 바깥 구역 — 같은 자리(같은 건물 좌표) 가게는 가게 앞 경계를 따라 나란히(사이 0.5m) 놓아 이중으로 겹쳐 보이지 않게 */
export function zonesOf(list: { id: string; lon: number; lat: number; area: number }[]): { id: string; area: number; ring: [number, number][] }[] {
  const groups = new Map<string, typeof list>();
  for (const x of list) { const k = `${x.lon.toFixed(6)},${x.lat.toFixed(6)}`; groups.set(k, [...(groups.get(k) ?? []), x]); }
  const out: { id: string; area: number; ring: [number, number][] }[] = [];
  const GAP = 0.5;
  for (const g of groups.values()) {
    const ls = g.map((x) => zoneLen(x.lon, x.lat, x.area));
    const total = ls.reduce<number>((s, l) => s + (l ?? 0), 0) + GAP * (ls.filter((l) => l != null).length - 1);
    let at = -total / 2;
    g.forEach((x, i) => {
      const l = ls[i];
      if (l == null) return;
      const ring = outdoorZone(x.lon, x.lat, x.area, at + l / 2);
      at += l + GAP;
      if (ring) out.push({ id: x.id, area: x.area, ring });
    });
  }
  return out;
}

// ── 가게 앞 도로 판단 안전장치 (T-193) ──
// 계획도로 자료(UPIS)에 없는 골목이면 엉뚱한 뒤쪽 도로를 전면으로 잡을 수 있다(예: 신셰프양꼬치 — 남현3길이 자료에 없어 9.3m 뒤 도로를 잡음).
// 아래 중 하나라도 걸리면 배치 그림·예시 테이블·남는 폭·바깥 구역 그림을 그리지 않는다.
/** 가게 점(건물 안쪽) → 잡은 도로 경계 거리가 이보다 멀면 가게 앞 도로가 아닐 수 있다 (m).
 *  지시안은 5m 였으나 가게 점이 건물 가운데라 정상 가게도 7~13m(명문 8.1·알쌈 12.6)여서 15m 로 둔다 (T-193 실측) */
export const MAX_FRONT_DIST = 15;
/** 잡은 도로 폭(중앙값)이 이보다 좁으면 골목 4m 비우기 계산이 무의미하다 (m) */
export const MIN_FRONT_WIDTH = 4;
/** 전면 경계선이 이 각도(도)보다 크게 꺾이면 모서리·뒷길을 잡은 것일 수 있다 */
export const MAX_FRONT_BEND = 35;

export type FrontCheck = { ok: true } | { ok: false; why: string };
export function frontCheck(f: Front | null): FrontCheck {
  if (!f) return { ok: false, why: "근처 40m 안에 도시계획 도로 자료가 없어요" };
  if (f.dist > MAX_FRONT_DIST) return { ok: false, why: `가장 가까운 계획도로가 ${Math.round(f.dist * 10) / 10}m 떨어져 있어 가게 앞 도로가 아닐 수 있어요 (도시계획 도로 자료에 없는 골목일 수 있음)` };
  if (f.width.med < MIN_FRONT_WIDTH) return { ok: false, why: `잡은 도로 폭이 ${Math.round(f.width.med * 10) / 10}m 로 좁아 계산이 맞지 않을 수 있어요` };
  // 토막 수는 쓰지 않는다 — 정상 가게(명문·알쌈)도 경계가 2토막으로 잡혀 41곳이 걸렸다(T-193 실측). 가장 긴 토막의 꺾임만 본다
  const segs = f.front.filter((s) => s.length >= 2).sort((a, b) => b.length - a.length);
  if (!segs.length) return { ok: false, why: "가게 앞 도로 경계를 잡지 못했어요" };
  const s = segs[0];
  const d0 = sub(s[1], s[0]), d1 = sub(s[s.length - 1], s[s.length - 2]);
  const cos = dot(d0, d1) / (len(d0) * len(d1) || 1);
  const bend = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
  if (bend > MAX_FRONT_BEND) return { ok: false, why: `가게 앞 도로 경계가 ${Math.round(bend)}° 꺾여 잡혀요 (모서리이거나 다른 도로를 잡았을 수 있음)` };
  return { ok: true };
}

// ── 실제 모양 도면용 자료 (T-213) — 북쪽 위, 가게 점 원점 미터 좌표 ──
export type PlanGeo = {
  own: Pt[][]; // 가게 필지 경계
  roadParcels: Pt[][]; // 맞닿은 도로 필지
  neighbors: Pt[][]; // 근처 가게 필지(남현동 자료)
  roads: Pt[][]; // 도시계획 도로 도형
  front: Pt[][]; q: Pt; t: Pt; n: Pt; W: number; keep: number; hydrants: Pt[];
};
type Poly = { type: string; coordinates: number[][][] };
export function planGeo(lon: number, lat: number, geo: unknown[] | undefined, others: { lon: number; lat: number; geo?: unknown[] }[] = []): PlanGeo | null {
  const f = frontOf(lon, lat);
  if (!f || !frontCheck(f).ok || !geo?.length) return null;
  const L = toLocal(lon, lat);
  const ring = (g: unknown): Pt[][] => { const p = g as Poly; return p?.type === "Polygon" ? p.coordinates.map((r) => r.map((c) => L([c[0], c[1]]))) : []; };
  const near = others.filter((o) => Math.hypot((o.lon - lon) * 88000, (o.lat - lat) * 111000) < 45 && o.geo?.length).map((o) => ring(o.geo![0])).flat();
  const r2 = (p: Pt): Pt => [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
  const R = (rs: Pt[][]) => rs.map((r) => r.map(r2));
  return { own: R(ring(geo[0])), roadParcels: R(geo.slice(1).flatMap(ring)), neighbors: R(near), roads: R(f.roads), front: R(f.front), q: r2(f.q), t: f.t, n: f.n, W: f.width.med, keep: KEEP, hydrants: f.hydrants.map(r2) };
}
