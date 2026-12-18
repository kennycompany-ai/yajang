"use client";
// 전체 화면 지도 — 끌기·확대·필지 강조가 필요한 실시간 상호작용이라 클라이언트 컴포넌트 예외.
// 바탕지도 3종 전환: 브이월드 일반·항공사진(실시간 WMTS) / 자체 공공데이터 지도(공공 SHP 로 구운 벡터 타일 /tiles).
// 브이월드가 실패하면(키 없음·점검·장애) 자체 지도로 자동 전환. 가게·필지·조례 색은 어느 바탕에서나 위에 겹친다.
// 축소: 25개 구를 옥외영업 조례 유형 색으로 / 확대(13~): 서울 전체 일반·휴게음식점 점.
import Link from "next/link";
import OwnerVerdict from "./OwnerVerdict";
import SampleNotice from "./SampleNotice";
import TwoSteps from "./TwoSteps";
import SaveShop from "./SaveShop";
import ChecklistGate from "./ChecklistGate";
import { SAMPLE_BY_ID, SAMPLE_SHOPS, yajangState } from "@/lib/samples";
import { useShops } from "@/lib/use-owner-store";
import { readApply } from "@/lib/apply-store";
import { CHANGE_EVENT } from "@/lib/owner-store";
import { More, OwnerPage } from "./owner";
import { Fragment, useEffect, useRef, useState } from "react";
import type * as ML from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { ORD_TYPE, SEOUL_STATUS, sealOf as sealFor, seoulVerdict, type SeoulStatus } from "@/lib/seoul";
import { baseDisabled, initialBase, type Basemap } from "@/lib/basemap";
import { areaLine } from "@/lib/area";
import { dotImage, iconOffsetExpr, slotOffsetPx, spreadSlots, translateExpr, type Slot } from "@/lib/spread";
import { FORMS, GWANAK, LINKS, TEL, telHref, type Tel } from "@/lib/contacts";

type Role = "owner" | "guest" | "gu";
const ROLE_LABEL: Record<Role, string> = { owner: "사장님", guest: "손님", gu: "구청" };
function distM(a: { lon: number; lat: number }, b: { lon: number; lat: number }) {
  const r = Math.PI / 180, x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.round(Math.sqrt(x * x + y * y) * 6371000);
}
/** 손님 보기 한 줄 — 규칙 근거 없이 */
function guestLine(st: SeoulStatus) {
  if (st === "limit23") return "조례상 밤 11시 ~ 아침 7시에는 바깥 자리 영업을 할 수 없는 곳";
  if (st === "limit22") return "조례상 밤 10시 ~ 아침 6시에는 바깥 자리 영업을 할 수 없는 곳";
  if (st === "disc") return "평소엔 시간 제한 없음 · 민원이 많으면 구청이 시간을 제한할 수 있는 곳";
  if (st === "unknown") return "바깥 자리 시간 규칙 확인 중";
  return "조례상 바깥 자리 시간 제한 없는 곳";
}
/** 확인서 버튼 — 서식 내려받기(download)·바깥 안내(새 창)·전화(tel:) */
function Btn({ href, dl, children }: { href: string; dl?: boolean; children: React.ReactNode }) {
  return dl ? <a className="bm-btn" href={href} download>{children}</a>
    : <a className="bm-btn" href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
}
function Call({ t }: { t: Tel }) {
  return <a className="bm-btn call" href={telHref(t)}>전화 · {t.dept} {t.num}</a>;
}
const DAL_COLOR = "#7a3fa3";
const DAL_MAX = 15;
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
/** 선·면의 대표점 — 선은 가운데 꼭짓점, 면은 첫 고리 평균 */
function midOf(g: GeoJSON.Geometry): [number, number] {
  const line = g.type === "LineString" ? g.coordinates : g.type === "MultiLineString" ? g.coordinates[0] : g.type === "Polygon" ? g.coordinates[0] : g.type === "MultiPolygon" ? g.coordinates[0][0] : g.type === "Point" ? [g.coordinates] : [];
  if (!line.length) return [126.978, 37.566];
  if (g.type === "Polygon" || g.type === "MultiPolygon") {
    const n = line.length; return [line.reduce((a, c) => a + c[0], 0) / n, line.reduce((a, c) => a + c[1], 0) / n];
  }
  if (line.length === 2) return [(line[0][0] + line[1][0]) / 2, (line[0][1] + line[1][1]) / 2];
  const c = line[Math.floor(line.length / 2)]; return [c[0], c[1]];
}
const ROAD_NOTE = "가게 앞 구간이 아니며, 길에 자리를 놓으려면 구청 도로점용 허가 필요";
const BASE_LABEL: Record<Basemap, string> = { vworld: "일반지도", satellite: "항공사진", own: "공공데이터 지도" };
// 자체 지도에서만 보이는 바탕 레이어 — 브이월드 위에서는 숨긴다
const OWN_ONLY = ["bg", "seoul-fill", "green", "water", "bldg", "road-line", "road-name", "bldg-name", "station-dot", "station-name"];
const VW = (key: string, layer: string, ext: string) => `https://api.vworld.kr/req/wmts/1.0.0/${key}/${layer}/{z}/{y}/{x}.${ext}`;

type Mode = "zone" | "own";
type Ord = { type: string; name: string; label: string };
type Stats = {
  fetched_at: string; mapped: number; total: Record<string, number>;
  by_gu: Record<string, Record<string, number>>; ordinances: Record<string, Ord>;
  services: Record<string, { kind: string; open: number }>;
};
type Sel = {
  id: string; n: string; k: string; b: string; st: SeoulStatus; gu: string; z: string; p: string; j: string;
  jm: string; o: string; ar: number; rd: string; nt: string; fa: string; a: string; lon: number; lat: number;
};
type Hit = { id: string; n: string; a: string; lon: number; lat: number; st: SeoulStatus; k: string };

const ZONE: [string, string, string][] = [
  ["il", "일반주거지역", "#f2e3a0"],
  ["jeon", "전용주거지역", "#e8c48a"],
  ["jun", "준주거지역", "#f0cfa6"],
  ["sang", "상업지역", "#f0c2cc"],
  ["gong", "공업지역", "#d6cbe6"],
  ["nok", "녹지지역", "#cfe2c4"],
  ["mix", "두 용도지역에 걸침", "#ddd8e4"],
];
const OWN: [string, string, string][] = [
  ["구 소유", "구 소유", "#2f6fdb"],
  ["시 소유", "시 소유", "#7b4fd6"],
  ["국가 소유", "국가 소유", "#1d9bb2"],
  ["개인", "개인", "#f1e3c8"],
  ["공동 소유", "공동 소유", "#e8d3a8"],
  ["법인", "법인", "#c9b79c"],
];
const ROAD = "#fbfaf6";
const WATER = "#b7d3e6";
const SHOW_SHOPS = 13;
/** 서울 경계 상자 [서남, 동북] — public/boundary/seoul.geojson 의 최소·최대 좌표 (「서울 전체 보기」) */
const SEOUL_BOUNDS: [[number, number], [number, number]] = [[126.7644, 37.4282], [127.1838, 37.7015]];
const NONE: Ord = { type: "none", name: "", label: "옥외영업 조례 없음" };

function fillExpr(mode: Mode): ML.ExpressionSpecification {
  const water = ["in", ["get", "jm"], ["literal", ["하천", "유지"]]];
  if (mode === "zone") {
    return ["case", ["==", ["get", "jm"], "도로"], ROAD, water, WATER,
      ["match", ["get", "z"], ...ZONE.flatMap(([k, , c]) => [k, c]), "#e4e1da"]] as unknown as ML.ExpressionSpecification;
  }
  return ["case", water, WATER, ["match", ["get", "o"], ...OWN.flatMap(([k, , c]) => [k, c]), "#dcdcdc"]] as unknown as ML.ExpressionSpecification;
}
const stColor = ["match", ["get", "st"], ...Object.entries(SEOUL_STATUS).flatMap(([k, v]) => [k, v.color]), "#999"] as unknown as ML.ExpressionSpecification;

function roadsOf(rd: string) {
  return rd ? rd.split(";").map((x) => { const [p, j, o] = x.split("|"); return { p, j, o }; }) : [];
}

export default function BigMap({ detailIds, center, vworldKey, defaultBasemap, initialId, pair = {}, pts = {}, zones = [] }: {
  detailIds: string[]; center: [number, number]; vworldKey: string; defaultBasemap: Basemap;
  /** 처음 열 때 선택해 둘 가게(대표 사례) */ initialId?: string;
  /** 「옆 가게와 비교」 짝 — 가게 id → 비교할 가게 id */ pair?: Record<string, string>;
  /** 「내 가게」 핀 위치 — 가게 id → [경도, 위도] (T-174) */ pts?: Record<string, [number, number]>;
  /** 신고한 바깥 구역 (T-182) */ zones?: { id: string; area: number; ring: [number, number][] }[];
}) {
  const [role] = useState<Role>("owner"); // 지도는 사장님 보기 (T159 §10)
  const mine = useShops(); // 이 브라우저에 남긴 「내 가게」 (T-174)
  const [cmp, setCmp] = useState<Sel | null>(null);
  const [done, setDone] = useState<Record<string, boolean>>({});
  /** ②줄 바깥 자리 면적 입력 — 화면 안 계산만, 가게가 바뀌면 비운다 */
  const [area, setArea] = useState("");
  const [legendOpen, setLegendOpen] = useState(false);
  const [sheetUp, setSheetUp] = useState(false); // 휴대폰 확인서 시트 — 처음 55%, 끌어올리면 펼침
  const touchY = useRef<number | null>(null);
  const [legendMax, setLegendMax] = useState<number | undefined>(undefined);
  // 범례는 검색 패널 아래까지만 (T-185) — 펼쳐도 ① 상호명 검색을 덮지 않게
  useEffect(() => {
    const fit = () => {
      const t = document.querySelector(".bm-title") as HTMLElement | null, b = document.querySelector(".bm") as HTMLElement | null;
      const l = document.querySelector(".bm-legend") as HTMLElement | null;
      if (!t || !b || !l) return;
      const bottomGap = b.getBoundingClientRect().bottom - l.getBoundingClientRect().bottom;
      setLegendMax(Math.max(120, b.getBoundingClientRect().bottom - bottomGap - t.getBoundingClientRect().bottom - 12));
    };
    fit();
    const ro = new ResizeObserver(fit);
    const t = document.querySelector(".bm-title"); if (t) ro.observe(t);
    window.addEventListener("resize", fit);
    return () => { ro.disconnect(); window.removeEventListener("resize", fit); };
  }, []); // T-180: 첫 화면 검색칸이 커져 범례는 접어 둠
  const [cmpDist, setCmpDist] = useState(0);
  const [partnerPt, setPartnerPt] = useState<{ lon: number; lat: number } | null>(null);
  const [base, setBase] = useState<Basemap>(initialBase(vworldKey, defaultBasemap));
  const [notice, setNotice] = useState("");
  const baseRef = useRef(base);
  baseRef.current = base;
  const el = useRef<HTMLDivElement>(null);
  const legendRef = useRef<HTMLDetailsElement>(null);
  const mapRef = useRef<ML.Map | null>(null);
  const [mode, setMode] = useState<Mode>("zone");
  const [sel, setSel] = useState<Sel | null>(null);
  useEffect(() => { setSheetUp(false); }, [sel?.id]); // 다른 가게를 고르면 시트는 다시 55%
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [top, setTop] = useState(50);
  const [ready, setReady] = useState(false);
  const [zoom, setZoom] = useState(16.5);
  const [dalOn, setDalOn] = useState(true);
  const [stats, setStats] = useState<Stats | null>(null);
  const pending = useRef<string | null>(initialId ?? null);
  // 신청 기록(apply-store) 이 바뀌면 지도 구역을 다시 그린다 (Kenny 지시 — 신청한 구역이 지도에 보이게)
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const on = () => setTick((t) => t + 1);
    window.addEventListener(CHANGE_EVENT, on);
    // 신청 화면 「지도에서 내 바깥 구역 보기」 → 그 가게로 이동·선택
    const onFocus = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; lon: number; lat: number }>).detail;
      if (!d) return;
      pending.current = d.id;
      mapRef.current?.flyTo({ center: [d.lon, d.lat], zoom: 18.6, duration: 800 });
    };
    window.addEventListener("yj-focus", onFocus);
    try { const f = sessionStorage.getItem("yj.focus"); if (f) { pending.current = f; sessionStorage.removeItem("yj.focus"); } } catch { /* 막힘 */ }
    return () => { window.removeEventListener(CHANGE_EVENT, on); window.removeEventListener("yj-focus", onFocus); };
  }, []);
  const detail = useRef(new Set(detailIds));
  // 같은 건물 좌표 가게는 화면에서 나란히 펼친다 (Kenny 지시 — spread.ts). 실제 좌표는 그대로
  const slotsRef = useRef<Map<string, Slot>>(new Map());
  if (!slotsRef.current.size) slotsRef.current = spreadSlots(Object.entries(pts).map(([id, [lon, lat]]) => ({ id, lon, lat })));

  const ordOf = (gu: string): Ord => stats?.ordinances[gu] ?? NONE;

  // 검색 — 서울 전체 색인(서버)
  useEffect(() => {
    const t = q.trim();
    if (!t) { setHits([]); return; }
    const h = setTimeout(async () => {
      try { const r = await fetch(`/api/search?q=${encodeURIComponent(t)}`); setHits(r.ok ? await r.json() : []); } catch { setHits([]); }
    }, 200);
    return () => clearTimeout(h);
  }, [q]);

  useEffect(() => {
    const h = document.querySelector("header") as HTMLElement | null;
    if (h) setTop(h.offsetHeight);
    let map: ML.Map | undefined;
    // 받는 중에 화면이 바뀌거나 개발 모드가 두 번 붙이면(앞의 것 정리) 앞의 것은 지도를 만들지 않는다 — 지도 2개가 겹쳐 네모·원이 안 보이던 문제
    let dead = false;
    (async () => {
      // 첫 화면에 꼭 필요한 작은 파일만 한꺼번에 받는다. 공원·물·역·구 경계(수백 KB)는 지도가 뜬 뒤 받는다(loadExtras).
      const [st, colors, gl, dal] = await Promise.all([
        fetch("/boundary/seoul-shops-stats.json").then((r) => r.json()) as Promise<Stats>,
        fetch("/boundary/line-colors.json").then((r) => r.json()) as Promise<Record<string, string>>,
        // 구 이름표: 조례 유형 + 가게 수 (code·name — data-pipeline/build_boundary.py)
        fetch("/boundary/seoul-gu-label.geojson").then((r) => r.json()),
        // 서울 달빛야장 1기 — 상권 거리 구간(선·면) + 이름 점. 데이터 = public/boundary/daldbit.geojson (기획 T-75)
        fetch("/boundary/daldbit.geojson").then((r) => r.json()).catch(() => ({ type: "FeatureCollection", features: [] })),
      ]);
      setStats(st);
      const maplibregl = await import("maplibre-gl");
      // 번들러가 worker 상대경로를 못 찾아서, public 에 둔 같은 버전 worker 를 지정 (maplibre-gl 6.22.0)
      maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (!el.current || dead) return;
      const origin = window.location.origin;
      // 사장님↔구청 전환 뒤 돌아와도 보던 자리 그대로 (이 탭에만 저장)
      let cam0: { c: [number, number]; z: number } | null = null;
      try { const v = JSON.parse(sessionStorage.getItem("yj.cam") ?? "null"); if (v && Array.isArray(v.c) && typeof v.z === "number") cam0 = v; } catch { /* 없음 */ }
      for (const f of gl.features) {
        const code = f.properties.code;
        const o = st.ordinances[code];
        const c = st.by_gu[code] ?? {};
        const n = Object.entries(c).filter(([k]) => !k.startsWith("k:")).reduce((a, [, v]) => a + v, 0);
        f.properties.t = o?.type ?? "none";
        f.properties.txt = `${f.properties.name}\n${ORD_TYPE[o?.type ?? "none"].label}\n음식점 ${n.toLocaleString()}곳`;
      }
      const dalPt = { type: "FeatureCollection", features: (dal.features as GeoJSON.Feature[]).map((f) => ({ type: "Feature", properties: f.properties, geometry: { type: "Point", coordinates: midOf(f.geometry) } })) };
      const guTypeExpr = ["match", ["get", "code"], ...Object.entries(st.ordinances).flatMap(([c, o]) => [c, ORD_TYPE[o.type].color]), ORD_TYPE.none.color] as unknown as ML.ExpressionSpecification;

      const m = new maplibregl.Map({
        container: el.current,
        center: cam0 ? cam0.c : [center[1], center[0]], zoom: cam0 ? cam0.z : initialId ? 18 : 17.5, // 시작 가게 없음(T-180) — 같은 동네를 가게 점이 보이게 minZoom: 9, maxZoom: 19,
        // 북쪽 고정 (T-170) — 돌리기·기울이기 끔. 사장님이 방향을 잃지 않게
        dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, bearing: 0,
        // 휴대폰 세로 화면에서도 서울 전체(「서울 전체 보기」)가 들어오도록 위아래를 넉넉히 — 서울 밖은 mask 가 덮는다
        maxBounds: [[126.40, 37.15], [127.55, 38.0]],
        localIdeographFontFamily: "'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
        attributionControl: false,
        style: {
          version: 8,
          glyphs: `${origin}/fonts/{fontstack}/{range}.pbf`,
          sources: {
            base: { type: "vector", tiles: [`${origin}/tiles/{z}/{x}/{y}`], minzoom: 10, maxzoom: 16 },
            // 서울·구 경계 — 토지소유 필지를 구별로 합쳐 만든 것 (data-pipeline/build_boundary.py)
            seoul: { type: "geojson", data: `${origin}/boundary/seoul.geojson` },
            mask: { type: "geojson", data: `${origin}/boundary/seoul-mask.geojson` },
            gu: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
            gulabel: { type: "geojson", data: gl },
            water: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
            // 길 찾기 표지 — 공원·산(토지소유 지목 공원·임야), 지하철역(서울 열린데이터 역사마스터)
            green: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
            stations: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
            // 옆 가게 비교 — 두 가게를 잇는 거리선
            cmpline: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
            dal: { type: "geojson", data: dal },
            dalpt: { type: "geojson", data: dalPt as GeoJSON.FeatureCollection },
            // 브이월드 배경지도 (국토교통부 WMTS) — 키가 있을 때만
            ...(vworldKey ? {
              "v-base": { type: "raster", tiles: [VW(vworldKey, "Base", "png")], tileSize: 256, minzoom: 6, maxzoom: 19, attribution: "배경지도 © 국토교통부 브이월드" },
              "v-sat": { type: "raster", tiles: [VW(vworldKey, "Satellite", "jpeg")], tileSize: 256, minzoom: 6, maxzoom: 19, attribution: "항공사진 © 국토교통부 브이월드" },
              "v-hyb": { type: "raster", tiles: [VW(vworldKey, "Hybrid", "png")], tileSize: 256, minzoom: 6, maxzoom: 19 },
            } as Record<string, ML.SourceSpecification> : {}),
          },
          layers: [
            { id: "bg-v", type: "background", paint: { "background-color": "#e9e7e1" } },
            { id: "bg", type: "background", paint: { "background-color": "#e6e3da" } },
            ...(vworldKey ? [
              { id: "v-base", type: "raster", source: "v-base", layout: { visibility: "none" }, paint: { "raster-saturation": -0.5, "raster-contrast": -0.15 } },
              { id: "v-sat", type: "raster", source: "v-sat", layout: { visibility: "none" } },
            ] as ML.LayerSpecification[] : []),
            { id: "seoul-fill", type: "fill", source: "seoul", paint: { "fill-color": "#f4f2ec" } },
            { id: "green", type: "fill", source: "green", paint: { "fill-color": "#cde3c2" } },
            { id: "gu-type", type: "fill", source: "gu", maxzoom: SHOW_SHOPS + 0.5,
              paint: { "fill-color": guTypeExpr, "fill-opacity": ["interpolate", ["linear"], ["zoom"], 12, 0.7, SHOW_SHOPS + 0.5, 0] } },
            { id: "water", type: "fill", source: "water", paint: { "fill-color": WATER } },
            { id: "parcel-fill", type: "fill", source: "base", "source-layer": "parcels", minzoom: SHOW_SHOPS,
              paint: { "fill-color": fillExpr("zone"), "fill-opacity": ["interpolate", ["linear"], ["zoom"], SHOW_SHOPS, 0, SHOW_SHOPS + 0.7, 0.85] } },
            { id: "parcel-line", type: "line", source: "base", "source-layer": "parcels", minzoom: 15,
              paint: { "line-color": "#3a3833", "line-width": ["interpolate", ["linear"], ["zoom"], 15, 0.2, 18, 0.9], "line-opacity": ["interpolate", ["linear"], ["zoom"], 15, 0.3, 17, 0.6] } },
            { id: "parcel-label", type: "symbol", source: "base", "source-layer": "parcels", minzoom: 17.6,
              filter: ["!=", ["get", "jm"], "도로"],
              layout: { "text-field": ["get", "j"], "text-font": ["sans"], "text-size": 10.5, "text-padding": 2, "text-anchor": "bottom", "text-offset": [0, -0.9] },
              paint: { "text-color": "#6a655b", "text-halo-color": "rgba(244,242,236,0.85)", "text-halo-width": 1 } },
            { id: "bldg", type: "fill", source: "base", "source-layer": "bldg", minzoom: 14,
              paint: { "fill-color": "#d9d4c8", "fill-opacity": 0.45, "fill-outline-color": "#8e8779" } },
            { id: "road-line", type: "line", source: "base", "source-layer": "roads",
              filter: ["<=", ["get", "c"], ["step", ["zoom"], 2, 13, 3, 15, 4]],
              paint: { "line-color": "#ffffff", "line-opacity": 0.9,
                "line-width": ["interpolate", ["linear"], ["zoom"], 10, ["match", ["get", "c"], 1, 2, 2, 1.5, 0.5], 17, ["match", ["get", "c"], 1, 14, 2, 10, 3, 6, 3]] } },
            { id: "mask", type: "fill", source: "mask", paint: { "fill-color": "#e6e3da", "fill-opacity": 0.92 } },
            { id: "gu-line", type: "line", source: "gu",
              paint: { "line-color": "#6b655a", "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.8, 15, 1.6], "line-dasharray": [3, 2], "line-opacity": 0.8 } },
            { id: "seoul-line", type: "line", source: "seoul",
              paint: { "line-color": "#2f2b25", "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 15, 4] } },
            ...(vworldKey ? [{ id: "v-hyb", type: "raster", source: "v-hyb", layout: { visibility: "none" } }] as ML.LayerSpecification[] : []),
            { id: "hi-road-fill", type: "fill", source: "base", "source-layer": "parcels", filter: ["in", ["get", "p"], ["literal", []]],
              paint: { "fill-color": "#2753b8", "fill-opacity": 0.12 } },
            { id: "hi-road", type: "line", source: "base", "source-layer": "parcels", filter: ["in", ["get", "p"], ["literal", []]],
              paint: { "line-color": "#2753b8", "line-width": 2.5, "line-dasharray": [1.6, 1.2] } },
            { id: "hi-own", type: "line", source: "base", "source-layer": "parcels", filter: ["==", ["get", "p"], ""],
              paint: { "line-color": "#1c1d1f", "line-width": 4 } },
            { id: "cmp-line", type: "line", source: "cmpline", paint: { "line-color": "#1c1d1f", "line-width": 2 } },

            { id: "road-name", type: "symbol", source: "base", "source-layer": "roads", minzoom: 12,
              filter: ["<=", ["get", "c"], ["step", ["zoom"], 2, 14, 3, 16, 4]],
              layout: { "symbol-placement": "line", "text-field": ["get", "n"], "text-font": ["sans"],
                "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10, 18, 14], "symbol-spacing": 400 },
              paint: { "text-color": "#4a463f", "text-halo-color": "#fff", "text-halo-width": 1.5 } },
            { id: "bldg-name", type: "symbol", source: "base", "source-layer": "bldg", minzoom: 15.5,
              filter: ["all", ["has", "nm"], [">=", ["get", "sa"], ["step", ["zoom"], 1500, 16.5, 300, 17.5, 0]]],
              layout: { "text-field": ["get", "nm"], "text-font": ["sans"], "text-size": 11, "symbol-sort-key": ["-", 0, ["get", "sa"]],
                "text-max-width": 8, "text-padding": 4 },
              paint: { "text-color": "#6b6355", "text-halo-color": "rgba(255,255,255,0.9)", "text-halo-width": 1.5 } },
            { id: "shop", type: "circle", source: "base", "source-layer": "shops", minzoom: SHOW_SHOPS,
              paint: {
                "circle-radius": ["interpolate", ["linear"], ["zoom"], SHOW_SHOPS, 1.6, 15, 3.5, 17, 6, 19, 9],
                "circle-color": stColor,
                "circle-stroke-color": "#fff", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], SHOW_SHOPS, 0, 15, 1, 17, 1.5],
              } },
            { id: "shop-sel", type: "circle", source: "base", "source-layer": "shops", filter: ["==", ["get", "id"], ""],
              paint: { "circle-radius": 10, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#1c1d1f", "circle-stroke-width": 3 } },
            { id: "shop-name", type: "symbol", source: "base", "source-layer": "shops", minzoom: 17.5,
              layout: { "text-field": ["get", "n"], "text-font": ["sans"], "text-size": 11, "text-offset": [0, 1.1], "text-anchor": "top", "text-optional": true },
              paint: { "text-color": "#222", "text-halo-color": "#fff", "text-halo-width": 1.5 } },
            // 달빛야장 — 가게 확대 단계(줌 15+)에서는 숨긴다 (가게가 「구역 안」으로 읽히지 않게)
            { id: "dal-fill", type: "fill", source: "dal", maxzoom: DAL_MAX, filter: ["==", ["geometry-type"], "Polygon"],
              paint: { "fill-color": DAL_COLOR, "fill-opacity": 0.18 } },
            { id: "dal-line", type: "line", source: "dal", maxzoom: DAL_MAX,
              layout: { "line-cap": "round", "line-join": "round" },
              paint: { "line-color": DAL_COLOR, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 3, 14, 7], "line-opacity": 0.9 } },
            { id: "dal-dot", type: "circle", source: "dalpt", maxzoom: DAL_MAX,
              paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 5, 14, 7], "circle-color": DAL_COLOR, "circle-stroke-color": "#fff", "circle-stroke-width": 2 } },
            { id: "station-dot", type: "circle", source: "stations", minzoom: 10.5,
              filter: [">=", ["get", "n"], ["step", ["zoom"], 2, 12, 1]],
              paint: {
                "circle-radius": ["interpolate", ["linear"], ["zoom"], 10.5, ["case", [">=", ["get", "n"], 2], 3.5, 2.5], 16, ["case", [">=", ["get", "n"], 2], 9, 7]],
                "circle-color": "#fff",
                "circle-stroke-color": ["case", [">=", ["get", "n"], 2], "#333", ["get", "c1"]],
                "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 10.5, 1.5, 16, 3.5] } },
            { id: "station-name", type: "symbol", source: "stations", minzoom: 11.5,
              filter: [">=", ["get", "n"], ["step", ["zoom"], 2, 12.5, 1]],
              layout: {
                // 역 이름 + 노선 번호(노선색) — 서울 열린데이터 역사마스터·노선별 역 정보
                "text-field": ["step", ["zoom"], ["get", "name"], 13.5, ["format",
                  ["get", "name"], {}, "\n", {},
                  ["get", "b1"], { "text-color": ["get", "c1"], "font-scale": 0.85 },
                  ["get", "b2"], { "text-color": ["get", "c2"], "font-scale": 0.85 },
                  ["get", "b3"], { "text-color": ["get", "c3"], "font-scale": 0.85 },
                  ["get", "b4"], { "text-color": ["get", "c4"], "font-scale": 0.85 },
                  ["get", "b5"], { "text-color": ["get", "c5"], "font-scale": 0.85 }]],
                "text-font": ["sans"], "text-size": ["interpolate", ["linear"], ["zoom"], 11.5, 11, 16, 14],
                "text-offset": [0, 0.9], "text-anchor": "top", "symbol-sort-key": ["-", 0, ["get", "n"]] },
              paint: { "text-color": "#1f2a37", "text-halo-color": "#fff", "text-halo-width": 2 } },
            { id: "gu-name", type: "symbol", source: "gulabel", maxzoom: SHOW_SHOPS,
              layout: { "text-field": ["step", ["zoom"], ["get", "name"], 11, ["get", "txt"]], "text-font": ["sans"],
                "text-size": ["interpolate", ["linear"], ["zoom"], 10, 12, 12.5, 15], "text-line-height": 1.3 },
              paint: { "text-color": "#2f2b25", "text-halo-color": "#fff", "text-halo-width": 2 } },
            { id: "dal-name", type: "symbol", source: "dalpt", maxzoom: DAL_MAX,
              layout: { "text-field": ["case", ["==", ["get", "cert"], "추정"], ["concat", ["get", "name"], "\n(대략 위치)"], ["get", "name"]],
                "text-font": ["sans"], "text-size": ["interpolate", ["linear"], ["zoom"], 9, 11, 14, 13], "text-offset": [0, 0.9], "text-anchor": "top",
                "text-allow-overlap": false, "symbol-sort-key": 0 },
              paint: { "text-color": DAL_COLOR, "text-halo-color": "#fff", "text-halo-width": 2 } },
            // 맨 위 글자 = 자리 우선: 거리 → 고른 가게 이름 (다른 가게 이름은 겹치면 숨는다)
            { id: "cmp-label", type: "symbol", source: "cmpline",
              layout: { "symbol-placement": "line-center", "text-field": ["get", "t"], "text-font": ["sans"], "text-size": 16,
                "text-rotation-alignment": "viewport", "text-anchor": "left", "text-offset": [0.7, 0], "text-allow-overlap": true },
              paint: { "text-color": "#1c1d1f", "text-halo-color": "#f4f2ec", "text-halo-width": 2.5 } },
            { id: "shop-sel-name", type: "symbol", source: "base", "source-layer": "shops", filter: ["in", ["get", "id"], ["literal", []]],
              layout: { "text-field": ["get", "n"], "text-font": ["sans"], "text-size": 16,
                "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 1.1, "text-justify": "auto" },
              paint: { "text-color": "#1c1d1f", "text-halo-color": "#f4f2ec", "text-halo-width": 3 } },
          ],
        },
      });
      map = m;
      m.touchZoomRotate.disableRotation();
      m.keyboard.disableRotation();
      // 확대·축소 버튼·출처 줄 없음 (T-188) — 손가락·휠로 확대, 출처는 「데이터 출처」 화면
      const toSel = (f: ML.MapGeoJSONFeature): Sel => {
        const [lon, lat] = (f.geometry as GeoJSON.Point).coordinates;
        return { ...(f.properties as unknown as Sel), lon, lat };
      };
      // 달빛야장 상권이 있는 구의 조례 상태 한 줄 — 시간 판정이 되는 구인지 팝업에서 바로 보이게
      const guOrd = (gu: string) => {
        const o = Object.values(st.ordinances).find((x) => x.name === gu);
        return o ? `${gu} — ${ORD_TYPE[o.type].label}` : `${gu} — 구 옥외영업 조례 없음 · 가게마다 신고·땅 주인 확인`;
      };
      const dalPop = new maplibregl.Popup({ closeButton: true, className: "bm-st", offset: 10, maxWidth: "280px" });
      for (const id of ["dal-dot", "dal-line", "dal-name", "dal-fill"]) {
        m.on("click", id, (e) => {
          const f = e.features?.[0];
          if (!f || e.defaultPrevented) return;
          e.preventDefault();
          const pr = f.properties as Record<string, string>;
          dalPop.setLngLat(e.lngLat).setHTML(
            `<b>${esc(pr.name)}</b> <span class="muted">${esc(pr.gu)}</span>` +
            `<div class="dal-k">서울 달빛야장 1기${pr.cert === "추정" ? " · 대략 위치" : ""}</div>` +
            (pr.desc ? `<div>${esc(pr.desc)}</div>` : "") +
            (pr.src ? `<div><a href="${esc(pr.src)}" target="_blank" rel="noopener noreferrer">${esc(pr.srcName || "출처")}</a></div>` : "") +
            `<div><b>${esc(guOrd(pr.gu))}</b></div>` +
            `<div class="muted">상권 위치 표시 — 바깥 자리 규칙은 가게별 확인서·구청에서 확인</div>`).addTo(m);
        });
        m.on("mouseenter", id, () => { m.getCanvas().style.cursor = "pointer"; });
      }
      const stPop = new maplibregl.Popup({ closeButton: true, className: "bm-st", offset: 10 });
      m.on("click", "station-dot", (e) => {
        const f = e.features?.[0];
        if (!f || e.defaultPrevented) return;
        e.preventDefault();
        const pr = f.properties as Record<string, string>;
        const cols = colors;
        const chips = pr.lines.split("|").map((l) => `<span class="chip" style="background:${cols[l] ?? "#555"}">${l}</span>`).join("");
        stPop.setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
          .setHTML(`<b>${pr.name}</b>${Number(pr.n) > 1 ? ` <span class="muted">환승 ${pr.n}개 노선</span>` : ""}<div class="chips">${chips}</div>`).addTo(m);
      });
      // 가게 점은 작아서 정확히 찍기 어렵다 → 누른 곳 주변(PC 12px·터치 22px)에서 가장 가까운 가게를 고른다
      const nearestShop = (pt: ML.Point, r: number): ML.MapGeoJSONFeature | undefined => {
        if (m.getZoom() < SHOW_SHOPS) return undefined;
        const fs = m.queryRenderedFeatures([[pt.x - r, pt.y - r], [pt.x + r, pt.y + r]], { layers: ["shop"] });
        const byId = (id: string) => fs.find((x) => x.properties.id === id) ?? (m.querySourceFeatures("base", { sourceLayer: "shops", filter: ["==", ["get", "id"], id] })[0] as ML.MapGeoJSONFeature | undefined);
        // 펼친 점·네모·원(같은 건물 가게) — 그려진 자리(실제 좌표 + 펼친 칸)에서 가장 가까운 것
        const z = m.getZoom();
        const marks = ["shop-spread", "marks-sq", "marks-dot"].filter((l) => m.getLayer(l));
        if (marks.length) {
          let bid: string | undefined, bd2 = r * r;
          for (const f of m.queryRenderedFeatures([[pt.x - r, pt.y - r], [pt.x + r, pt.y + r]], { layers: marks })) {
            const id = String(f.properties?.id ?? "");
            const q0 = m.project((f.geometry as GeoJSON.Point).coordinates as [number, number]);
            const [dx, dy] = slotOffsetPx(slotsRef.current.get(id), z);
            const d = (q0.x + dx - pt.x) ** 2 + (q0.y + dy - pt.y) ** 2;
            if (d <= bd2) { bd2 = d; bid = id; }
          }
          const f = bid ? byId(bid) : undefined;
          if (f) return f;
        }
        // 내 가게·신고 표시(네모·원)·바깥 구역을 눌러도 그 가게로 (T-228) — 원래 점은 투명이라 그 위 표시에서 id 를 얻어 가게 점을 찾는다
        const extra = ["marks-sq", "marks-dot", "zones-fill"].filter((l) => m.getLayer(l));
        if (extra.length) {
          const hit = m.queryRenderedFeatures([[pt.x - r, pt.y - r], [pt.x + r, pt.y + r]], { layers: extra })[0];
          const id = hit?.properties?.id as string | undefined;
          if (id) {
            const f = fs.find((x) => x.properties.id === id) ?? (m.querySourceFeatures("base", { sourceLayer: "shops", filter: ["==", ["get", "id"], id] })[0] as ML.MapGeoJSONFeature | undefined);
            if (f) return f;
          }
        }
        let best: ML.MapGeoJSONFeature | undefined, bd = r * r;
        for (const f of fs) {
          if (slotsRef.current.has(String(f.properties.id))) continue; // 펼친 가게는 위에서 그려진 자리로 판정
          const q = m.project((f.geometry as GeoJSON.Point).coordinates as [number, number]);
          const d = (q.x - pt.x) ** 2 + (q.y - pt.y) ** 2;
          if (d <= bd) { bd = d; best = f; }
        }
        return best;
      };
      const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
      const HIT = touch ? 22 : 12;
      m.on("click", (e) => {
        if (e.defaultPrevented) return;
        const f = nearestShop(e.point, HIT);
        if (f) { setCmp(null); setSel(toSel(f)); e.preventDefault(); }
      });
      m.on("click", "gu-type", (e) => {
        if (e.defaultPrevented) return;
        m.easeTo({ center: e.lngLat, zoom: Math.max(m.getZoom() + 2, SHOW_SHOPS + 1), duration: 600 });
        e.preventDefault();
      });
      m.on("click", (e) => { if (!e.defaultPrevented) { setSel(null); setCmp(null); } });
      m.on("zoom", () => setZoom(m.getZoom()));
      // 마우스 올림 팝업 없음 (T-183) — 누르면 확인서. 커서만 누를 수 있는 곳에서 손가락
      m.on("mousemove", (e) => {
        const shop = nearestShop(e.point, HIT);
        m.getCanvas().style.cursor = shop || m.queryRenderedFeatures(e.point, { layers: ["station-dot"] }).length ? "pointer" : "";
      });
      // 검색으로 고른 가게: 이동이 끝나면 타일에서 찾아 선택
      m.on("idle", () => {
        const id = pending.current;
        if (!id) return;
        const f = m.queryRenderedFeatures({ layers: ["shop"], filter: ["==", ["get", "id"], id] })[0];
        if (f) { pending.current = null; setSel(toSel(f)); }
      });
      // 브이월드 타일이 연달아 실패하면 자체 지도로 자동 전환
      let vErr = 0;
      m.on("error", (e) => {
        const sid = (e as unknown as { sourceId?: string }).sourceId ?? "";
        if (!sid.startsWith("v-") || baseRef.current === "own") return;
        if (++vErr >= 3) {
          vErr = 0;
          setBase("own");
          setNotice("브이월드 지도를 불러오지 못해 공공데이터 지도로 바꿨습니다");
        }
      });
      m.on("sourcedata", (e) => { if (e.sourceId?.startsWith("v-") && e.isSourceLoaded) vErr = 0; });
      // 지도가 뜬 뒤 받는 부가 데이터 — 공원·물(자체 지도 바탕), 지하철역, 구 경계(서울 전체 보기 색)
      let extras = false;
      const loadExtras = () => {
        if (extras) return; extras = true;
        for (const [id, f] of [["gu", "seoul-gu"], ["stations", "stations"], ["water", "seoul-water"], ["green", "seoul-green"]] as const)
          (m.getSource(id) as ML.GeoJSONSource | undefined)?.setData(`${origin}/boundary/${f}.geojson`);
      };
      m.once("idle", loadExtras);
      setTimeout(loadExtras, 8000); // 바탕 타일이 늦어 idle 이 늦게 와도 8초 뒤엔 받는다
      m.on("load", () => {
        mapRef.current = m; setReady(true);
        m.on("moveend", () => { try { const c = m.getCenter(); sessionStorage.setItem("yj.cam", JSON.stringify({ c: [c.lng, c.lat], z: m.getZoom() })); } catch { /* 막힘 */ } });
        // 테스트가 줌·중심·레이어를 읽는 조회용 핸들 (design.md §8) — 운영 빌드에는 두지 않는다
        if (process.env.NODE_ENV !== "production") (window as unknown as { __bm?: unknown }).__bm = { map: m, ready: true };
      });
    })();
    // 다른 화면으로 갈 때 지도 정리는 다음 틈에 — 화면 전환이 먼저 그려지게 (T-221)
    return () => { dead = true; const mm = map; mapRef.current = null; setTimeout(() => mm?.remove(), 0); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    m.setPaintProperty("parcel-fill", "fill-color", fillExpr(mode));
  }, [mode, ready]);

  // 바탕지도 전환 — 바탕 레이어만 켜고 끈다. 가게·필지·조례 색 레이어는 그대로
  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    const own = base === "own" || !vworldKey;
    const vis = (id: string, on: boolean) => m.getLayer(id) && m.setLayoutProperty(id, "visibility", on ? "visible" : "none");
    OWN_ONLY.forEach((id) => vis(id, own));
    vis("v-base", !own && base === "vworld");
    vis("v-sat", !own && base === "satellite");
    vis("v-hyb", !own && base === "satellite");
    // 브이월드 위에서는 덮개를 옅게 — 바탕 글자가 읽히도록
    m.setPaintProperty("mask", "fill-opacity", own ? 0.92 : 0.5);
    m.setPaintProperty("gu-type", "fill-opacity", ["interpolate", ["linear"], ["zoom"], 12, own ? 0.7 : 0.45, SHOW_SHOPS + 0.5, 0]);
    m.setPaintProperty("parcel-fill", "fill-opacity", ["interpolate", ["linear"], ["zoom"], SHOW_SHOPS, 0, SHOW_SHOPS + 0.7, own ? 0.85 : base === "satellite" ? 0.25 : 0.35]);
    m.setPaintProperty("parcel-line", "line-color", base === "satellite" ? "#ffffff" : "#3a3833");
  }, [base, ready, vworldKey]);

  // 바탕 전환 안내는 6초 뒤 저절로 닫는다 — 휴대폰에서 확인서를 오래 가리지 않게
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  // 달빛야장 켜기/끄기
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    for (const id of ["dal-fill", "dal-line", "dal-dot", "dal-name"]) if (m.getLayer(id)) m.setLayoutProperty(id, "visibility", dalOn ? "visible" : "none");
  }, [dalOn, ready]);

  // 선택한 가게의 땅(검은 선)·맞닿은 도로(파란 점선) 강조 — 필지 번호로 바탕 타일에서 바로 찾는다
  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    const roads = sel ? roadsOf(sel.rd).map((r) => r.p) : [];
    m.setFilter("hi-own", ["==", ["get", "p"], sel?.p ?? ""]);
    m.setFilter("hi-road", ["in", ["get", "p"], ["literal", roads]]);
    m.setFilter("hi-road-fill", ["in", ["get", "p"], ["literal", roads]]);
    m.setFilter("shop-sel", ["in", ["get", "id"], ["literal", [sel?.id ?? "", cmp?.id ?? ""]]]);
    m.setPaintProperty("shop-sel", "circle-translate", translateExpr(slotsRef.current.get(sel?.id ?? cmp?.id ?? "")) as ML.ExpressionSpecification); // 펼친 자리로
    const other = cmp ?? (role !== "guest" ? partnerPt : null);
    (m.getSource("cmpline") as ML.GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: sel && other ? [{
      type: "Feature", properties: { t: `${distM(sel, other)}m` },
      geometry: { type: "LineString", coordinates: [[sel.lon, sel.lat], [other.lon, other.lat]] } }] : [] });
    const named = [sel?.id ?? "", cmp?.id ?? "", sel && role !== "guest" ? (pair[sel.id] ?? "") : ""];
    m.setFilter("shop-sel-name", ["in", ["get", "id"], ["literal", named]]);
    m.setFilter("shop-name", ["!", ["in", ["get", "id"], ["literal", named]]]);
    if (!sel) return;
    if (cmp) {
      m.fitBounds([[Math.min(sel.lon, cmp.lon), Math.min(sel.lat, cmp.lat)], [Math.max(sel.lon, cmp.lon), Math.max(sel.lat, cmp.lat)]],
        { padding: window.innerWidth > 640 ? { top: 120, bottom: 120, left: 440, right: 480 } : { top: topPad() + 30, bottom: Math.min(window.innerHeight * 0.55, m.getContainer().clientHeight - topPad() - 110), left: 50, right: 50 }, maxZoom: 18.5, duration: 600 });
      return;
    }
    if (window.innerWidth <= 640) {
      // 휴대폰: 여백(padding) 대신 offset 으로 — 큰 여백이 남으면 좁은 화면에서 지도가 비어 보였다.
      // 고른 가게를 제목칸 아래 ~ 확인서 시트(화면 55%) 위 보이는 영역 가운데에 둔다
      const H = m.getContainer().clientHeight, top = topPad(), sheet = window.innerHeight * 0.45;
      const y = (top + Math.max(top + 80, H - sheet)) / 2;
      const zero = { top: 0, bottom: 0, left: 0, right: 0 };
      m.easeTo({ center: [sel.lon, sel.lat], zoom: Math.max(m.getZoom(), 18), padding: zero, offset: [0, y - H / 2], duration: 500 });
      return;
    }
    const pad = { top: 80, bottom: 80, left: 80, right: 460 };
    if (m.getZoom() < 17.5) m.easeTo({ center: [sel.lon, sel.lat], zoom: 18, padding: pad, duration: 600 });
    else m.easeTo({ center: [sel.lon, sel.lat], padding: pad, duration: 400 });
  }, [sel, cmp, ready, partnerPt, role]);

  // 휴대폰: 위쪽 제목칸(검색·탭)에 가려지는 만큼 지도 여백을 둔다
  function topPad() { return ((document.querySelector(".bm-title") as HTMLElement | null)?.offsetHeight ?? 0) + 24; }
  // 고른 가게가 바뀌면 확인 항목 체크를 비우고, 비교할 옆 가게 거리를 미리 잰다
  useEffect(() => {
    setDone({}); setArea("");
    const m = mapRef.current, pid = sel ? pair[sel.id] : undefined;
    // 데스크톱에서 가게를 고르면 범례를 접는다. 「범례」 클릭의 toggle 이벤트가 아직 처리 전이면 state 는 이미 false 라
    // React 가 DOM 을 건드리지 않아 열린 채 남는다 → DOM 도 직접 닫는다 (뒤늦은 toggle 은 닫힌 상태를 읽는다)
    if (sel && window.innerWidth > 640) { setLegendOpen(false); if (legendRef.current) legendRef.current.open = false; }
    if (!m || !sel || !pid) { setCmpDist(0); setPartnerPt(null); return; }
    const f = m.querySourceFeatures("base", { sourceLayer: "shops", filter: ["==", ["get", "id"], pid] })[0];
    if (!f) { setCmpDist(0); setPartnerPt(null); return; }
    const [lon, lat] = (f.geometry as GeoJSON.Point).coordinates;
    setCmpDist(distM(sel, { lon, lat }));
    setPartnerPt({ lon, lat });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel?.id, ready]);
  useEffect(() => { if (window.innerWidth <= 640) setLegendOpen(false); }, []);

  const pick = (h: Hit) => {
    setQ(""); setHits([]); setCmp(null);
    pending.current = h.id;
    mapRef.current?.flyTo({ center: [h.lon, h.lat], zoom: 18, duration: 900 });
  };

  const ord = sel ? ordOf(sel.gu) : null;
  const gw = sel?.gu === GWANAK;
  const nam = gw && !!sel?.j?.startsWith("남현동");
  const v = sel && ord ? seoulVerdict(sel.st, ord.name || "이 구", ord.label, sel.z) : null;
  const roads = sel ? roadsOf(sel.rd) : [];
  const showShops = zoom >= SHOW_SHOPS;
  const partnerId = sel ? pair[sel.id] : undefined;
  const compare = () => {
    const m = mapRef.current;
    if (!m || !partnerId) return;
    const f = m.querySourceFeatures("base", { sourceLayer: "shops", filter: ["==", ["get", "id"], partnerId] })[0];
    if (!f) return;
    const [lon, lat] = (f.geometry as GeoJSON.Point).coordinates;
    setCmp({ ...(f.properties as unknown as Sel), lon, lat });
  };
  const closeSel = () => { setSel(null); setCmp(null); };
  // 서울 전체 보기 — 확인서·비교를 닫고 서울 경계 전체가 들어오게 (구별 조례 색이 보이는 줌)
  const showAll = () => {
    closeSel(); pending.current = null;
    const m = mapRef.current;
    if (!m) return;
    const pad = window.innerWidth > 640 ? { top: 40, bottom: 40, left: 440, right: 40 } : { top: topPad(), bottom: 56, left: 16, right: 16 };
    // 가게를 고를 때 easeTo 로 남은 여백(padding)이 계산에 더해져 휴대폰에선 맞추지 못하므로, 여백 없이 카메라를 직접 계산해 옮긴다
    const zero = { top: 0, bottom: 0, left: 0, right: 0 };
    m.setPadding(zero);
    const cam = m.cameraForBounds(SEOUL_BOUNDS, { padding: pad });
    if (cam) m.easeTo({ center: cam.center, zoom: Math.min(cam.zoom ?? 10, SHOW_SHOPS - 1), padding: zero, duration: 700 });
  };
  const verdictOf = (s: Sel) => { const o = ordOf(s.gu); return seoulVerdict(s.st, o.name || "이 구", o.label, s.z); };

  const isLimit = (st: SeoulStatus) => st === "limit23" || st === "limit22";
  const toggle = (k: string) => setDone((d) => ({ ...d, [k]: !d[k] }));
  const sealOf = sel ? sealFor(sel.st) : null;
  const areaRes = areaLine(area, sel?.fa);

  // 야장 표시 (T-174·182·184) — 신고 완료 = 초록 네모, 야장 해요·신고 전 = 주황 원. 크기는 가게 점과 같이 줌 따라.
  // 표시한 가게는 원래 가게 점을 숨겨 두 번 그리지 않는다. 신고 완료는 신고한 바깥 구역(면)도 줌 17+ 에서.
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    const pos = new Map(SAMPLE_SHOPS.map((x) => [x.shopId, [x.lon, x.lat] as [number, number]]));
    const feats: GeoJSON.Feature[] = [];
    // 이 브라우저 기록이 예시보다 우선 (T-230) — 야장 해요를 끄면 예시 가게도 네모·원이 사라진다
    const recOf = new Map(mine.map((x) => [x.shopId, x.rec]));
    for (const x of SAMPLE_SHOPS) if (!recOf.has(x.shopId)) feats.push({ type: "Feature", properties: { id: x.shopId, f: x.status === "filed" ? 1 : 0 }, geometry: { type: "Point", coordinates: [x.lon, x.lat] } });
    for (const { shopId, rec } of mine) {
      const st = yajangState(shopId, rec);
      if (!st) continue;
      const c = pos.get(shopId) ?? pts[shopId];
      if (c) feats.push({ type: "Feature", properties: { id: shopId, f: st === "filed" ? 1 : 0 }, geometry: { type: "Point", coordinates: c } });
    }
    const ids = feats.map((f) => f.properties!.id as string);
    const grouped = [...slotsRef.current.keys()];
    // 표시한 가게는 원래 점을 투명하게(빼면 검색·누르기로 고를 수 없다 — T-223) — 네모·원만 보인다
    // 같은 건물 가게(grouped)도 원래 점은 투명하게 두고 펼친 그림(shop-spread)으로 그린다
    const hide: ML.ExpressionSpecification = ["case", ["in", ["get", "id"], ["literal", [...ids, ...grouped]]], 0, 1];
    const DOT = [0.16, 0.35, 0.6, 0.9], SQ = [0.3, 0.55, 0.85, 1.15]; // 줌 13·15·17·19 icon-size (점 = 원 지름 2R ÷ 20px)
    const sz = (v: number[]) => ["interpolate", ["linear"], ["zoom"], 13, v[0], 15, v[1], 17, v[2], 19, v[3]] as ML.ExpressionSpecification;
    if (!m.getLayer("shop-spread")) {
      for (const [k, v] of Object.entries(SEOUL_STATUS)) if (!m.hasImage(`st-${k}`)) m.addImage(`st-${k}`, dotImage(v.color), { pixelRatio: 2 });
      if (!m.hasImage("dot-intent")) m.addImage("dot-intent", dotImage("#b07800"), { pixelRatio: 2 });
      m.addLayer({ id: "shop-spread", type: "symbol", source: "base", "source-layer": "shops", minzoom: SHOW_SHOPS,
        layout: { "icon-image": ["concat", "st-", ["get", "st"]], "icon-size": sz(DOT), "icon-offset": iconOffsetExpr(slotsRef.current, DOT) as ML.ExpressionSpecification,
          "icon-allow-overlap": true, "icon-ignore-placement": true } }, "shop-sel");
    }
    m.setFilter("shop-spread", ["all", ["in", ["get", "id"], ["literal", grouped]], ["!", ["in", ["get", "id"], ["literal", ids]]]]);
    m.setPaintProperty("shop", "circle-opacity", hide);
    m.setPaintProperty("shop", "circle-stroke-opacity", hide);
    const data: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: feats };
    const src = m.getSource("marks") as ML.GeoJSONSource | undefined;
    if (src) { src.setData(data); return; }
    m.addSource("zones", { type: "geojson", data: { type: "FeatureCollection", features: zones.map((z) => ({ type: "Feature", properties: { id: z.id, a: z.area }, geometry: { type: "Polygon", coordinates: [z.ring] } })) } });
    m.addLayer({ id: "zones-fill", type: "fill", source: "zones", minzoom: 17, paint: { "fill-color": ["case", ["==", ["coalesce", ["get", "s"], 1], 0], "rgba(176,120,0,0.28)", "rgba(46,160,67,0.32)"] } }, "shop");
    m.addLayer({ id: "zones-line", type: "line", source: "zones", minzoom: 17, paint: { "line-color": ["case", ["==", ["coalesce", ["get", "s"], 1], 0], "#b07800", "#2ea043"], "line-width": 2 } }, "shop");
    m.addSource("marks", { type: "geojson", data });
    if (!m.hasImage("sq-filed")) {
      const n = 40, c = document.createElement("canvas"); c.width = c.height = n;
      const g = c.getContext("2d")!; g.fillStyle = "#ffffff"; g.fillRect(0, 0, n, n); g.fillStyle = "#2a9d8f"; g.fillRect(4, 4, n - 8, n - 8);
      m.addImage("sq-filed", g.getImageData(0, 0, n, n), { pixelRatio: 2 }); // 20px 네모(흰 테두리)
    }
    m.addLayer({ id: "marks-dot", type: "symbol", source: "marks", minzoom: SHOW_SHOPS, filter: ["==", ["get", "f"], 0],
      layout: { "icon-image": "dot-intent", "icon-size": sz(DOT), "icon-offset": iconOffsetExpr(slotsRef.current, DOT) as ML.ExpressionSpecification,
        "icon-allow-overlap": true, "icon-ignore-placement": true } }, "shop-sel");
    // 네모는 원보다 조금 크게 (T-230 web 크기 유지) — 같은 건물이면 펼친 칸으로
    m.addLayer({ id: "marks-sq", type: "symbol", source: "marks", minzoom: SHOW_SHOPS, filter: ["==", ["get", "f"], 1],
      layout: { "icon-image": "sq-filed", "icon-size": sz(SQ), "icon-offset": iconOffsetExpr(slotsRef.current, SQ) as ML.ExpressionSpecification,
        "icon-allow-overlap": true, "icon-ignore-placement": true } }, "shop-sel");
  }, [ready, mine, pts, zones, tick]);

  // 내 가게 중 신고 완료 + 바깥 면적이 있는 곳의 구역 면 (T-226) — 서버에서 한 번 계산해 받아 「zones」 에 더한다
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    // 신청 ② 에서 정한 면적(신고 전) 또는 신고 완료 가게의 바깥 면적 — 신고 전은 주황, 완료는 초록
    // 기록이 있는 가게는 예시 구역 대신 기록대로 (T-230) — 야장 해요가 꺼져 있으면 구역도 없다
    const recIds = new Set(mine.map((x) => x.shopId));
    const want = mine.filter(({ shopId, rec }) => yajangState(shopId, rec))
      .map(({ shopId, rec }) => ({ shopId, filed: !!rec.filed, area: readApply(shopId).area ?? (rec.filed ? rec.info?.outdoorArea ?? SAMPLE_BY_ID.get(shopId)?.outdoorArea ?? null : null) }))
      .filter((x) => x.area && (pts[x.shopId] || SAMPLE_BY_ID.has(x.shopId)));
    let alive = true;
    Promise.all(want.map(async (x) => {
      try { const r = await fetch(`/api/zone?id=${encodeURIComponent(x.shopId)}&area=${x.area}`); const j = await r.json() as { ring: [number, number][] | null }; return j.ring ? { id: x.shopId, area: x.area!, ring: j.ring, s: x.filed ? 1 : 0 } : null; } catch { return null; }
    })).then((got) => {
      if (!alive) return;
      const src = m.getSource("zones") as ML.GeoJSONSource | undefined;
      const all = [...zones.filter((z) => !recIds.has(z.id)).map((z) => ({ ...z, s: 1 })), ...got.filter((z): z is { id: string; area: number; ring: [number, number][]; s: number } => !!z)];
      src?.setData({ type: "FeatureCollection", features: all.map((z) => ({ type: "Feature", properties: { id: z.id, a: z.area, s: z.s }, geometry: { type: "Polygon", coordinates: [z.ring] } })) });
    });
    return () => { alive = false; };
  }, [ready, mine, pts, zones, tick]);

  return (
    <div className="bm" style={{ top }}>
      <div ref={el} className="bm-map" />
      {(["tl", "tr", "bl", "br"] as const).map((k) => (
        <svg key={k} className={`bm-reg ${k}`} viewBox="0 0 18 18" aria-hidden="true"><path d="M9 0v18M0 9h18" stroke="currentColor" strokeWidth="1.5" /></svg>
      ))}

      <div className={`bm-base${sel ? " has-sel" : ""}`} role="group" aria-label="바탕지도">
        {(["vworld", "satellite", "own"] as Basemap[]).map((b) => (
          <button key={b} className={base === b ? "on" : ""} aria-pressed={base === b} disabled={baseDisabled(b, vworldKey)}
            title={baseDisabled(b, vworldKey) ? "브이월드 인증키 설정 전" : undefined}
            onClick={() => { setNotice(""); setBase(b); }}>{BASE_LABEL[b]}</button>
        ))}
      </div>
      {notice && <button className="bm-notice" onClick={() => setNotice("")}>{notice}</button>}

      <div className={`bm-title${sel ? " has-sel" : ""}`}>
        <TwoSteps now={sel ? 2 : 1} compact={!!sel} />
        <div className="bm-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" strokeLinecap="square" /></svg>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="우리 가게 이름(상호명) 넣기" aria-label="① 상호명 검색" />
          {hits.length > 0 && (
            <div className="bm-hits">
              {hits.map((s) => (
                <button key={s.id} onClick={() => pick(s)}>
                  <i style={{ background: SEOUL_STATUS[s.st]?.color }} /><b>{s.n}</b><span>{s.a}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {/* 역할 전환은 맨 위 「사장님 | 구청」 하나 (T159 §10) — 지도는 사장님 보기 */}
        {showShops && role !== "guest" && (
          <div className="bm-mode">
            <span>바탕 색</span>
            <button className={mode === "zone" ? "on" : ""} aria-pressed={mode === "zone"} onClick={() => setMode("zone")}>용도지역</button>
            <button className={mode === "own" ? "on" : ""} aria-pressed={mode === "own"} onClick={() => setMode("own")}>땅 소유</button>
          </div>
        )}
        <div className="bm-tools">
          <button type="button" onClick={showAll}>서울 전체 보기</button>
          <label className="bm-dal" title={zoom >= DAL_MAX ? "지도를 줄이면 보입니다" : undefined}>
            <input type="checkbox" checked={dalOn} onChange={(e) => setDalOn(e.target.checked)} />
            <i aria-hidden="true" />달빛야장 6곳{dalOn && zoom >= DAL_MAX ? <span className="hint"> · 줄이면 보임</span> : null}
          </label>
          <a href="/sources">데이터 출처</a>
        </div>
      </div>

      <details ref={legendRef} className={`bm-legend${sel ? " has-sel" : ""}`} style={legendMax ? { maxHeight: legendMax } : undefined} open={legendOpen} onToggle={(e) => setLegendOpen((e.target as HTMLDetailsElement).open)}>
        <summary>범례</summary>
        <div className="body">
          {showShops ? (
            <>
              <div className="bm-lh">가게 점 · 서울 {stats?.mapped.toLocaleString() ?? "…"}곳</div>
              {(Object.keys(SEOUL_STATUS) as SeoulStatus[]).filter((k) => stats?.total[k]).map((k) => (
                <div className="r" key={k}><i className="dot" style={{ background: SEOUL_STATUS[k].color }} />{SEOUL_STATUS[k].label}<b>{stats?.total[k]?.toLocaleString()}</b></div>
              ))}
              <div className="bm-lh">야장 표시 (가까이 보면)</div>
              <div className="r" data-testid="legend-filed"><span className="mk st sq" />야장 신고 완료</div>
              <div className="r"><span className="mk st intent" />야장 해요 · 신고 전</div>
              <div className="r"><span className="mk st zone" />신고한 바깥 구역 · <span className="mk st zone apply" />신청 중 구역 (가까이 보면)</div>
              <div className="bm-lh">{mode === "zone" ? "바탕 = 용도지역" : "바탕 = 땅 소유"}</div>
              {(mode === "zone" ? ZONE.filter(([k]) => k !== "jeon") : OWN).map(([k, label, c]) => (
                <div className="r" key={k}><i className="sq" style={{ background: c }} />{label}</div>
              ))}
              <div className="bm-lh">선택한 가게</div>
              <div className="r"><span className="bm-key own" />가게 땅</div>
              <div className="r"><span className="bm-key road" />맞닿은 도로 필지(땅 경계)</div>
              <div className="r sub">{ROAD_NOTE}</div>
            </>
          ) : (
            <>
              <div className="bm-lh">구별 옥외영업(야장) 조례</div>
              {stats && (() => { const os = Object.values(stats.ordinances); const has = os.filter((o) => o.type !== "plan").length, plan = os.length - has; return (
                <p className="muted small" style={{ margin: "0 0 6px" }}>25개 구 중 조례 있는 구 {has}{plan ? ` · 제정 예고 ${plan}` : ""} · 없는 구 {25 - os.length} — 구마다 규칙이 다릅니다</p>); })()}
              {Object.entries(ORD_TYPE).map(([k, o]) => (
                <div className="r" key={k}><i className="sq" style={{ background: o.color }} />{o.label}</div>
              ))}
              <p className="muted small" style={{ margin: "6px 0 0" }}>확대하면 서울 음식점·카페 {stats?.mapped.toLocaleString() ?? "…"}곳이 보입니다</p>
            </>
          )}
        </div>
      </details>

      {sel && v && cmp && (
        <aside className="bm-panel with-base" aria-label="옆 가게와 비교">
          <button className="bm-x" onClick={closeSel} aria-label="닫기"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M1 1l12 12M13 1 1 13" stroke="currentColor" strokeWidth="2" /></svg></button>
          <h2 className="bm-cmp-h">{distM(sel, cmp)}m 사이, 규칙이 다릅니다</h2>
          <p className="bm-basis">두 가게 자리의 용도지역이 달라 {ordOf(sel.gu).name || "구"} 옥외영업 조례상 시간 규칙이 다릅니다.</p>
          <div className="bm-cmp">
            {[sel, cmp].map((s) => { const vv = verdictOf(s); return (
              <div key={s.id}>
                <div className="small"><i style={{ background: SEOUL_STATUS[s.st]?.color }} />{s.id === sel.id ? "고른 가게" : "옆 가게"}</div>
                <div className="nm">{s.n}</div>
                <p className={`hd${isLimit(s.st) ? " limit" : ""}`}>{vv.head}</p>
                <p className="z">용도지역 {s.z || "-"}</p>
                {detail.current.has(s.id) && <Link className="small" href={`/shop/${encodeURIComponent(s.id)}`}>조문 원문 보기</Link>}
              </div>
            ); })}
          </div>
          <div className="bm-act"><button onClick={() => setCmp(null)}>{sel.n} 확인서로 돌아가기</button></div>
        </aside>
      )}

      {sel && v && !cmp && (
        <aside className={`bm-panel with-base${sheetUp ? " up" : ""}`} aria-label={`${sel.n} 확인서`}>
          <button type="button" className="bm-grip" aria-label={sheetUp ? "확인서 접기" : "확인서 펼치기"} aria-expanded={sheetUp}
            onClick={() => setSheetUp((v) => !v)}
            onTouchStart={(e) => { touchY.current = e.touches[0].clientY; }}
            onTouchEnd={(e) => { const y0 = touchY.current; touchY.current = null; if (y0 == null) return; const d = e.changedTouches[0].clientY - y0; if (d < -30) setSheetUp(true); else if (d > 30) setSheetUp(false); }}>
            <span />{sheetUp ? "접기" : "끌어올려 펼치기"}
          </button>
          <button className="bm-x" onClick={closeSel} aria-label="닫기"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M1 1l12 12M13 1 1 13" stroke="currentColor" strokeWidth="2" /></svg></button>
          {role === "owner" && <SaveShop shopId={sel.id} name={sel.n} className="in-panel" />}
          <div className="bm-doc">
            <p className="bm-meta">{sel.id === initialId ? "예시 가게 · 관악구 남현동 (사당역 인근)" : `${ordOf(sel.gu).name || ""} · ${sel.b}`}</p>
            {role === "gu" && sealOf && <div key={sel.id} className={`bm-seal${sealOf[1] ? "" : " ink"}`} aria-hidden="true">{sealOf[0]}</div>}
            {role !== "owner" && <p className={`bm-status${role !== "guest" && isLimit(sel.st) ? " limit" : ""}`}>
              <i style={{ background: SEOUL_STATUS[sel.st]?.color }} />{role === "guest" ? guestLine(sel.st) : v.head}
            </p>}
            <h2 className={`bm-name${role === "owner" ? " owner" : ""}`}>{sel.n}</h2>
            {role !== "owner" && <p className="bm-basis">{role === "guest" ? "바깥 자리를 실제로 운영하는지는 가게마다 다릅니다." : v.basis}</p>}
            {role !== "guest" && partnerId && <div className="bm-act"><button onClick={compare}>{cmpDist ? `${cmpDist}m ` : ""}옆 가게와 비교</button></div>}
          </div>

          {role === "owner" && (
            <div className="bm-now">
              <SampleNotice shopId={sel.id} />
              {(() => { const r = mine.find((x) => x.shopId === sel.id)?.rec; return r?.yajang === "yes" ? (
                <p className="mine-note" data-testid="mine-note"><span className={`mk st${r.filed ? " sq" : " intent"}`} /> 내 가게 — {r.filed ? "야장 해요 · 신고 완료" : "야장 해요 · 신고 전"} <Link href={`/shop/${encodeURIComponent(sel.id)}/apply`}>내 신청 →</Link></p>) : null; })()}
              <OwnerPage>
                <OwnerVerdict id={sel.id} kind={sel.st === "unknown" ? "other" : sel.st} max={3} gu={(sel.a.match(/(\S+구)\s/) ?? [])[1] ?? ""} />
              </OwnerPage>
            </div>
          )}
          {role === "guest" && (
            <table className="bm-tbl">
              <tbody>
                <tr><th scope="row">소재지</th><td>{sel.a}</td></tr>
                <tr><th scope="row">업종</th><td>{sel.k} · {sel.b}</td></tr>
              </tbody>
            </table>
          )}
          {role === "owner" && (
            <>
            <div className="bm-detail" data-testid="bm-detail"><More label="더 보기 — 신고서·서식·땅 주인">
            <table className="bm-tbl">
              <tbody>
                <tr><th scope="row">소재지</th><td>{sel.a}</td></tr>
                  <tr><th scope="row">지번</th><td>{sel.j}</td></tr>
                  <tr><th scope="row">용도지역</th><td>{sel.z || "-"}</td></tr>
                  <tr><th scope="row">조례</th><td>{ord?.name ? `${ord.name} — ${ord.label}` : ord?.label}</td></tr>
              </tbody>
            </table>
              <h3>바깥 자리 준비: 확인할 항목</h3>
              <table className="bm-check">
                <tbody>
                  <tr className={done.t ? "done" : ""}>
                    <td className="k"><label><input type="checkbox" checked={!!done.t} onChange={() => toggle("t")} /><span><span className="no">①</span>조례 시간</span></label></td>
                    <td>{v.head.replace(/^조례상 /, "")}
                      {detail.current.has(sel.id) && <span className="sub"><Link href={`/shop/${encodeURIComponent(sel.id)}`}>조문 원문 보기</Link></span>}</td>
                  </tr>
                  <tr className={done.a ? "done" : ""}>
                    <td className="k"><label><input type="checkbox" checked={!!done.a} onChange={() => toggle("a")} /><span><span className="no">②</span>영업장 면적 변경신고</span></label></td>
                    <td>
                      <div className="bm-btns">
                        <Link className="bm-btn" href={`/shop/${encodeURIComponent(sel.id)}/draft?${new URLSearchParams({ ...(sel.fa ? { fa: String(sel.fa) } : {}), ...(areaRes.ok && area.trim() ? { out: area.trim() } : {}) })}`}>내 가게 신고서 초안</Link>
                        <Btn href={FORMS.change41.hwp} dl>신고서 서식 받기 HWP</Btn>
                        <Btn href={FORMS.change41.pdf} dl>PDF</Btn>
                        {gw && <Btn href={LINKS.gwanakOutdoor}>관악구 옥외영업 신고 안내</Btn>}
                        <Btn href={LINKS.gov24Change}>정부24에서 신청</Btn>
                      </div>
                      <span className="sub">바꾼 날부터 7일 안에 신고 · 수수료 9,300원(온라인 8,300원){sel.fa ? ` · 인허가에 등록된 면적 ${sel.fa}㎡ (참고)` : ""}</span>
                      <details className="bm-more"><summary>자세히</summary>
                        <p>바깥 자리를 영업장에 넣으려면 변경신고를 하고, 그 자리를 쓸 권한이 있다는 서류를 냅니다 (식품위생법 시행규칙 제43조). 서식은 별지 제41호 원본(국가법령정보센터)입니다.</p>
                      </details>
                      {gw && <div className="bm-btns"><Call t={TEL.hygiene} /></div>}
                      <label className="bm-area"><span>바깥 자리 면적</span>
                        <input type="text" inputMode="decimal" autoComplete="off" value={area} onChange={(e) => setArea(e.target.value)} aria-describedby="bm-area-out" />㎡</label>
                      <span id="bm-area-out" className={`bm-area-out${areaRes.ok ? " ok" : ""}`} aria-live="polite">{areaRes.text}</span></td>
                  </tr>
                  <tr className={done.l ? "done" : ""}>
                    <td className="k"><label><input type="checkbox" checked={!!done.l} onChange={() => toggle("l")} /><span><span className="no">③</span>바깥 자리 땅 주인</span></label></td>
                    <td>
                      <dl className="land">
                        <dt><span className="bm-key own" />가게 땅</dt><dd>{sel.j} · {sel.jm} · {sel.o}</dd>
                        {roads.map((r) => (<Fragment key={r.p}><dt><span className="bm-key road" />앞 도로</dt><dd>{r.j} · {r.o}</dd></Fragment>))}
                      </dl>
                      <div className="bm-btns">
                        {gw && <Btn href={FORMS.landContract.hwp} dl>견본 토지 사용계약서 HWP</Btn>}
                        {roads.length > 0 && <><Btn href={FORMS.road24.hwp} dl>도로점용허가 신청서 HWP</Btn><Btn href={FORMS.road24.pdf} dl>PDF</Btn></>}
                        {roads.length > 0 && (gw ? <Btn href={LINKS.gwanakRoadOnline}>관악구 도로점용 온라인 신청</Btn> : <Btn href={LINKS.gov24Road}>정부24 도로점용 안내</Btn>)}
                      </div>
                      <span className="sub">가게 땅에 놓으면 땅을 쓸 권한 서류 · 도로에 놓으면 구청 도로점용 허가</span>
                      <details className="bm-more"><summary>자세히</summary>
                        <p>가게 땅: 땅을 쓸 권한(임대차·사용 승낙 등)을 증명하는 서류 — {gw ? "관악구가 민원편람에 올린 견본 계약서를 쓸 수 있습니다" : "관할 구청 양식을 확인하세요"}.</p>
                        {roads.length > 0 && <p>앞 도로 = 맞닿은 도로 필지(땅 경계) — {ROAD_NOTE}. 신청서는 도로법 시행규칙 별지 제24호 원본입니다.</p>}
                      </details>
                      {gw && roads.length > 0 && <div className="bm-btns"><Call t={nam ? TEL.roadNamhyeon : TEL.road} /></div>}
                    </td>
                  </tr>
                  <tr className={done.c ? "done" : ""}>
                    <td className="k"><label><input type="checkbox" checked={!!done.c} onChange={() => toggle("c")} /><span><span className="no">④</span>상권 협약</span></label></td>
                    <td>{nam ? <>근처 사당오락 달빛야장 — 상생협약 체결(서울시 2026-12) · 내용은 구청 확인</> : <>달빛야장 같은 상권 사업이면 상생협약 확인</>}
                      {gw && <div className="bm-btns">{nam && <Btn href={LINKS.seoulPact}>서울시 보도자료</Btn>}<Call t={TEL.commerce} /></div>}</td>
                  </tr>
                </tbody>
              </table>
              {sel.nt && <p className="bm-note">{sel.nt} — 확인 필요</p>}
              <div className="bm-disc">
                {gw ? <div className="bm-btns"><span>신고 문의</span><Call t={TEL.hygiene} /></div> : <div>신고 문의는 관할 구청 위생 담당</div>}
                <details className="bm-more"><summary>자세히</summary>
                  <p>땅 구분은 확인의 출발점입니다 — 사용권한이나 점용허가를 증명하지 않습니다. 실제 가능 여부와 필요한 서류는 구청에 확인하세요.</p>
                </details>
              </div>
              </More></div>
              <div className="bm-dock" data-testid="bm-dock">
                <div className="bm-dock-row">
                  <ChecklistGate sticky shopId={sel.id} name={sel.n} href={`/shop/${encodeURIComponent(sel.id)}/apply?step=1`} />
                </div>
                <p className="bm-foot">참고용이에요. 최종 결정은 구청이 해요.</p>
              </div>
            </>
          )}

          {role === "gu" && (
            <>
              <h3><span className="bm-key own" />가게 자리 땅</h3>
              <table className="bm-tbl">
                <tbody>
                  <tr><th scope="row">소재지</th><td>{sel.a}</td></tr>
                  <tr><th scope="row">지번</th><td>{sel.j} ({sel.jm}, {Math.round(sel.ar)}㎡)</td></tr>
                  <tr><th scope="row">소유</th><td>{sel.o}</td></tr>
                  <tr><th scope="row">용도지역</th><td>{sel.z || "-"}</td></tr>
                  {sel.fa && <tr><th scope="row">인허가 면적</th><td>{sel.fa}㎡</td></tr>}
                </tbody>
              </table>
              <h3><span className="bm-key road" />맞닿은 도로</h3>
              {roads.length === 0 ? <p className="muted">1m 안에 맞닿은 도로 필지 없음</p> : (
                <table className="bm-tbl"><tbody>{roads.map((r) => (<tr key={r.p}><th scope="row">{r.j}</th><td>{r.o}</td></tr>))}</tbody></table>
              )}
              {roads.length > 0 && <p className="muted">맞닿은 도로 필지(땅 경계) — {ROAD_NOTE}</p>}
              {sel.nt && <p className="bm-note">{sel.nt} — 확인 필요</p>}
              {gw && <p className="muted bm-depts">담당 부서: 위생과 {TEL.hygiene.num} · 도시관리과 {(nam ? TEL.roadNamhyeon : TEL.road).num} · 지역상권활성화과 {TEL.commerce.num}</p>}
              <div className="bm-act" style={{ marginTop: 16 }}><a className="btn" href="/gu">구청 확인 화면</a></div>
            </>
          )}
        </aside>
      )}
    </div>
  );
}
