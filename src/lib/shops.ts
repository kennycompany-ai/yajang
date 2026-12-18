import raw from "@/data/namhyeon.json";
import { HIDDEN_SET } from "./hidden-shops";

export type Status = "limit23" | "limit22" | "free" | "limit23est" | "unknown";

export type Shop = {
  id: string;
  name: string;
  biz: string;
  addr: string;
  jibun: string;
  lon: number;
  lat: number;
  scl: string | null;
  surr: string;
  zones: string[];
  st: Status;
  src: "landuse" | "zone" | "surr" | "none";
  lic_ymd: string | null;
  site_area?: string | null;
  zones_bldg?: string[];
  land?: Land;
};

/** 가게 앞 땅 — 토지소유공간정보(필지·지목·소유 구분). 경계 근처·도로 없음은 note 로 「확인 필요」 */
export type Land = {
  pnu: string;
  jibun: string;
  jimok: string;
  own: string;
  area: number;
  roads: { jibun: string; own: string }[];
  note: string | null;
  geo: unknown[];
};

const snapshot = raw as unknown as {
  built_at: string;
  area: { name: string; gu: string; dong: string; why: string; center: [number, number] };
  ordin: {
    name: string; promulgated: string; no: string; dept: string; url: string;
    art2: string; art4: string; art5: string; art6: string;
  };
  rule43: string;
  rule43_head: string;
  counts: Record<Status, number>;
  total: number;
  shops: Shop[];
  sources: { name: string; org: string; url: string; at: string; n: string; note?: string }[];
  crosscheck?: Record<string, number>;
  citydata: {
    area: string; code: string; time: string; lvl: string; min: number; max: number;
    fcst: { t: string; lvl: string; min: number; max: number }[];
  };
  spop: { source: string; dong: string; date: string; hourly: Record<string, number> };
};

// 화면에서 뺀 가게(hidden-shops.ts)를 걸러 내고 수·출처 문구를 다시 센다
const kept = snapshot.shops.filter((s) => !HIDDEN_SET.has(s.id));
const removed = snapshot.shops.length - kept.length;
const recount = { ...snapshot.counts };
for (const s of snapshot.shops) if (HIDDEN_SET.has(s.id) && recount[s.st] != null) recount[s.st] -= 1;
export const data: typeof snapshot = {
  ...snapshot, shops: kept, total: snapshot.total - removed, counts: recount,
  sources: snapshot.sources.map((x) => ({ ...x, n: x.n.replace(`영업 중 ${snapshot.total}곳`, `영업 중 ${snapshot.total - removed}곳`) })),
};
export const shops = data.shops;
export const byId = new Map(shops.map((s) => [s.id, s]));

// 첫 화면 예시 두 가게 — 직선 21m, 같은 골목에서 답이 갈린다
export const EXAMPLE_IDS = ["3200000-101-2017-00387", "3200000-101-2026-00373"];

export const STATUS: Record<Status, { short: string; color: string; ink: string }> = {
  limit23: { short: "23시부터 금지", color: "#e4572e", ink: "#fff" },
  limit22: { short: "22시부터 금지", color: "#a4161a", ink: "#fff" },
  limit23est: { short: "23시부터 금지(구청 확인)", color: "#f3a712", ink: "#1b1b1b" },
  free: { short: "조례상 시간 제한 없음", color: "#2a9d8f", ink: "#fff" },
  unknown: { short: "확인 필요", color: "#8d99ae", ink: "#fff" },
};

/** 판정 카드의 큰 줄 — 「신고하고 옥외영업을 한다면, 이 자리의 조례상 금지 시간」 */
export function verdict(s: Shop): { head: string; basis: string } {
  const z = s.zones.join(" · ");
  switch (s.st) {
    case "limit23":
      return { head: "밤 11시 ~ 아침 7시 옥외영업 금지", basis: `가게 자리 용도지역 ${z} → 조례 제5조 제1호 (일반주거지역)` };
    case "limit22":
      return { head: "밤 10시 ~ 아침 6시 옥외영업 금지", basis: `가게 자리 용도지역 ${z} → 조례 제5조 제2호 (전용주거지역)` };
    case "free":
      return { head: "이 조례의 시간 제한 없음", basis: `가게 자리 용도지역 ${z} → 조례 제5조 금지 지역(일반·전용주거) 아님` };
    case "limit23est":
      return {
        head: "밤 11시 ~ 아침 7시 옥외영업 금지 (구청 확인)",
        basis: `건축물대장에서 용도지역을 못 찾아, 인허가의 영업장 주변 구분 「${s.surr}」으로 판단 — 구청 확인 필요`,
      };
    default:
      return { head: "확인 필요", basis: unknownReason(s) };
  }
}

export function unknownReason(s: Shop): string {
  const surr = s.surr ? `인허가 주변 구분 「${s.surr}」만으로는 판단 불가.` : "인허가에 주변 구분도 비어 있음.";
  return `토지이용계획·건축물대장에서 이 지번의 용도지역을 찾지 못함. ${surr} 구청 확인 필요`;
}

export function search(q: string): Shop[] {
  const t = q.replace(/\s+/g, "").toLowerCase();
  if (!t) return [];
  return shops.filter((s) => (s.name + s.addr + s.jibun).replace(/\s+/g, "").toLowerCase().includes(t)).slice(0, 20);
}

export function mapPoints(list: Shop[] = shops) {
  return list.map((s) => ({ id: s.id, name: s.name, lat: s.lat, lon: s.lon, st: s.st }));
}

// ── 서울 전체 가게 통합 조회 (T-181) ──────────────────────────────────────────
// 남현동(시범 상세 데이터)이면 그대로, 아니면 서울 가게 색인(basemap/shops-index.json) + 구별 조례 상태로 만든다.
// 서버 전용(파일 읽기). 문서확인번호는 shopId 기반이라 그대로 동작한다.
import { readFile as _readFile } from "node:fs/promises";
import _path from "node:path";
import { seoulVerdict, type SeoulStatus } from "./seoul";

export type AnyShop = Shop & {
  /** 남현동 시범 상세 데이터(가게 앞 실측·앞집 거리·관악 연락처)가 있는 가게 */
  pilot: boolean;
  source: "pilot" | "seoul";
  /** 「관악구」 꼴 */
  gu: string;
  /** 서울 지도 판정 7종 (limit23·limit22·free·disc·plan·none·unknown) */
  seoulSt: SeoulStatus;
  /** 「일반음식점」 · 「휴게음식점」 */
  kind: string;
  /** 구 조례 — 이름·유형 한 줄 (없으면 undefined) */
  ord?: { type: string; name: string; label: string };
};

type IdxRow = [string, string, string, number, number, string, string];
let _idx: Map<string, IdxRow> | null = null;
let _ords: Record<string, { type: string; name: string; label: string }> | null = null;
async function _load() {
  if (!_idx) {
    const rows = JSON.parse(await _readFile(_path.join(process.cwd(), "basemap", "shops-index.json"), "utf-8")) as IdxRow[];
    _idx = new Map(rows.map((r) => [r[0], r]));
  }
  if (!_ords) {
    const st = JSON.parse(await _readFile(_path.join(process.cwd(), "public", "boundary", "seoul-shops-stats.json"), "utf-8")) as { ordinances: Record<string, { type: string; name: string; label: string }> };
    _ords = Object.fromEntries(Object.values(st.ordinances).map((o) => [o.name, o]));
  }
  return { idx: _idx, ords: _ords };
}

const toStatus = (s: SeoulStatus): Status => (s === "limit23" || s === "limit22" || s === "free" ? s : "unknown");

/** 서울 어느 가게든 — 없으면 null (async: 색인 파일을 처음 한 번 읽는다) */
export async function getShopAny(id: string): Promise<AnyShop | null> {
  const { idx, ords } = await _load();
  const p = byId.get(id);
  if (p) {
    const gu = "관악구";
    const seoulSt: SeoulStatus = p.st === "limit23est" ? "limit23" : p.st;
    return { ...p, pilot: true, source: "pilot", gu, seoulSt, kind: p.biz.includes("휴게") ? "휴게음식점" : "일반음식점", ord: ords[gu] };
  }
  const r = HIDDEN_SET.has(id) ? undefined : idx.get(id);
  if (!r) return null;
  const addr = r[2].startsWith("서울") ? r[2] : `서울특별시 ${r[2]}`;
  const gu = (addr.match(/(\S+구)\s/) ?? [])[1] ?? "";
  const seoulSt = (r[5] as SeoulStatus) ?? "unknown";
  const kind = r[6] === "휴" ? "휴게음식점" : "일반음식점";
  return {
    id: r[0], name: r[1], biz: kind, addr, jibun: "", lon: r[3], lat: r[4], scl: null, surr: "", zones: [],
    st: toStatus(seoulSt), src: "none", lic_ymd: null,
    pilot: false, source: "seoul", gu, seoulSt, kind, ord: ords[gu],
  };
}

/** 판정 큰 줄 + 근거 — 남현동은 기존 verdict, 서울은 구별 조례(seoulVerdict) */
export function verdictAny(s: AnyShop): { head: string; basis: string } {
  if (s.pilot) return verdict(s);
  return seoulVerdict(s.seoulSt, s.gu, s.ord?.label, s.zones.join(" · "));
}
