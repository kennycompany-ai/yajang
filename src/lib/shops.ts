import snapshot from "@/data/namhyeon.json";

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

export const data = snapshot as unknown as {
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

export const shops = data.shops;
export const byId = new Map(shops.map((s) => [s.id, s]));

// 첫 화면 예시 두 가게 — 직선 21m, 같은 골목에서 답이 갈린다
export const EXAMPLE_IDS = ["3200000-101-2017-00387", "3200000-101-2026-00373"];

export const STATUS: Record<Status, { short: string; color: string; ink: string }> = {
  limit23: { short: "23시부터 금지", color: "#e4572e", ink: "#fff" },
  limit22: { short: "22시부터 금지", color: "#a4161a", ink: "#fff" },
  limit23est: { short: "23시부터 금지(추정)", color: "#f3a712", ink: "#1b1b1b" },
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
        head: "밤 11시 ~ 아침 7시 옥외영업 금지 (추정)",
        basis: `건축물대장에서 용도지역을 못 찾아, 인허가의 영업장 주변 구분 「${s.surr}」으로 추정 — 구청 확인 필요`,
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
