"use client";
// 구청 판정 지도 (T-225) — 사장님 메인 지도(BigMap)와 같은 엔진(MapLibre)·바탕지도·조작감.
// 같은 것: 바탕 타일(/tiles·브이월드), 줌 9~19, 서울 경계 밖 이동 제한, 북쪽 고정, 휠·핀치·더블클릭 확대, 가게 점 색(조례 상태),
//   신고 완료 = 초록 네모 · 신고 전 = 주황 원 (예시 가게 + 이 브라우저 기록), 줌 17+ 신고한 바깥 구역 면.
// 다른 것: 가게를 누르면 오른쪽 패널(판정 근거)로 — /gu?shop={id} 를 새로고침 없이. 판정 자료가 없는 가게는 이름·조례 상태만 작은 창으로.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type * as ML from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { SEOUL_STATUS } from "@/lib/seoul";
import { initialBase, type Basemap } from "@/lib/basemap";
import { SAMPLE_BY_ID, SAMPLE_SHOPS, yajangState } from "@/lib/samples";
import { readApply } from "@/lib/apply-store";
import { dotImage, iconOffsetExpr, slotOffsetPx, spreadSlots, translateExpr, type Slot } from "@/lib/spread";
import { useShops } from "@/lib/use-owner-store";

const SHOW_SHOPS = 13;
const WATER = "#b7d3e6";
const ROAD = "#fbfaf6";
const ZONE: [string, string][] = [["il", "#f2e3a0"], ["jeon", "#e8c48a"], ["jun", "#f0cfa6"], ["sang", "#f0c2cc"], ["gong", "#d6cbe6"], ["nok", "#cfe2c4"], ["mix", "#ddd8e4"]];
const VW = (key: string, layer: string, ext: string) => `https://api.vworld.kr/req/wmts/1.0.0/${key}/${layer}/{z}/{y}/{x}.${ext}`;
const OWN_ONLY = ["bg", "seoul-fill", "green", "water", "bldg", "road-line", "road-name", "bldg-name"];
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

type Zone = { id: string; area: number; ring: [number, number][] };

export default function GuMap({ center, selId, known, vworldKey, defaultBasemap, pts, zones }: {
  center: [number, number]; selId: string;
  /** 판정 근거 자료가 있는 가게 — 누르면 패널로 */ known: string[];
  vworldKey: string; defaultBasemap: Basemap;
  /** 이 브라우저 「내 가게」 위치 찾기용 — 가게 id → [경도, 위도] */ pts: Record<string, [number, number]>;
  zones: Zone[];
}) {
  const router = useRouter();
  const mine = useShops();
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<ML.Map | null>(null);
  const [ready, setReady] = useState(false);
  const knownRef = useRef(new Set(known));
  const selRef = useRef(selId);
  selRef.current = selId;
  // 같은 건물 좌표 가게는 화면에서 나란히 (spread.ts) — 남현동 가게 좌표 기준
  const slotsRef = useRef<Map<string, Slot>>(new Map());
  if (!slotsRef.current.size) slotsRef.current = spreadSlots(Object.entries(pts).map(([id, [lon, lat]]) => ({ id, lon, lat })));

  useEffect(() => {
    let map: ML.Map | undefined;
    (async () => {
      const maplibregl = await import("maplibre-gl");
      maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (!el.current) return;
      const origin = window.location.origin;
      const base = initialBase(vworldKey, defaultBasemap);
      const own = base === "own" || !vworldKey;
      const stColor = ["match", ["get", "st"], ...Object.entries(SEOUL_STATUS).flatMap(([k, v]) => [k, v.color]), "#999"] as unknown as ML.ExpressionSpecification;
      const vis = (on: boolean) => ({ visibility: on ? "visible" : "none" }) as const;
      const m = new maplibregl.Map({
        container: el.current,
        center: [center[1], center[0]], zoom: 17, minZoom: 9, maxZoom: 19,
        dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0, bearing: 0,
        maxBounds: [[126.40, 37.15], [127.55, 38.0]],
        localIdeographFontFamily: "'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
        attributionControl: false,
        style: {
          version: 8,
          glyphs: `${origin}/fonts/{fontstack}/{range}.pbf`,
          sources: {
            base: { type: "vector", tiles: [`${origin}/tiles/{z}/{x}/{y}`], minzoom: 10, maxzoom: 16 },
            seoul: { type: "geojson", data: `${origin}/boundary/seoul.geojson` },
            mask: { type: "geojson", data: `${origin}/boundary/seoul-mask.geojson` },
            water: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
            green: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
            ...(vworldKey ? {
              "v-base": { type: "raster", tiles: [VW(vworldKey, "Base", "png")], tileSize: 256, minzoom: 6, maxzoom: 19 },
              "v-sat": { type: "raster", tiles: [VW(vworldKey, "Satellite", "jpeg")], tileSize: 256, minzoom: 6, maxzoom: 19 },
            } as Record<string, ML.SourceSpecification> : {}),
          },
          layers: [
            { id: "bg-v", type: "background", paint: { "background-color": "#e9e7e1" } },
            { id: "bg", type: "background", layout: vis(own), paint: { "background-color": "#e6e3da" } },
            ...(vworldKey ? [
              { id: "v-base", type: "raster", source: "v-base", layout: vis(!own && base === "vworld"), paint: { "raster-saturation": -0.5, "raster-contrast": -0.15 } },
              { id: "v-sat", type: "raster", source: "v-sat", layout: vis(!own && base === "satellite") },
            ] as ML.LayerSpecification[] : []),
            { id: "seoul-fill", type: "fill", source: "seoul", layout: vis(own), paint: { "fill-color": "#f4f2ec" } },
            { id: "green", type: "fill", source: "green", layout: vis(own), paint: { "fill-color": "#cde3c2" } },
            { id: "water", type: "fill", source: "water", layout: vis(own), paint: { "fill-color": WATER } },
            { id: "parcel-fill", type: "fill", source: "base", "source-layer": "parcels", minzoom: SHOW_SHOPS,
              paint: { "fill-color": ["case", ["==", ["get", "jm"], "도로"], ROAD, ["in", ["get", "jm"], ["literal", ["하천", "유지"]]], WATER,
                ["match", ["get", "z"], ...ZONE.flat(), "#e4e1da"]] as unknown as ML.ExpressionSpecification,
                "fill-opacity": ["interpolate", ["linear"], ["zoom"], SHOW_SHOPS, 0, SHOW_SHOPS + 0.7, own ? 0.85 : base === "satellite" ? 0.25 : 0.35] } },
            { id: "parcel-line", type: "line", source: "base", "source-layer": "parcels", minzoom: 15,
              paint: { "line-color": base === "satellite" ? "#ffffff" : "#3a3833", "line-width": ["interpolate", ["linear"], ["zoom"], 15, 0.2, 18, 0.9], "line-opacity": ["interpolate", ["linear"], ["zoom"], 15, 0.3, 17, 0.6] } },
            { id: "bldg", type: "fill", source: "base", "source-layer": "bldg", minzoom: 14, layout: vis(own),
              paint: { "fill-color": "#d9d4c8", "fill-opacity": 0.45, "fill-outline-color": "#8e8779" } },
            { id: "road-line", type: "line", source: "base", "source-layer": "roads", layout: vis(own),
              filter: ["<=", ["get", "c"], ["step", ["zoom"], 2, 13, 3, 15, 4]],
              paint: { "line-color": "#ffffff", "line-opacity": 0.9,
                "line-width": ["interpolate", ["linear"], ["zoom"], 10, ["match", ["get", "c"], 1, 2, 2, 1.5, 0.5], 17, ["match", ["get", "c"], 1, 14, 2, 10, 3, 6, 3]] } },
            { id: "mask", type: "fill", source: "mask", paint: { "fill-color": "#e6e3da", "fill-opacity": own ? 0.92 : 0.5 } },
            { id: "seoul-line", type: "line", source: "seoul", paint: { "line-color": "#2f2b25", "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 15, 4] } },
            { id: "road-name", type: "symbol", source: "base", "source-layer": "roads", minzoom: 12, layout: { ...vis(own), "symbol-placement": "line", "text-field": ["get", "n"], "text-font": ["sans"],
                "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10, 18, 14], "symbol-spacing": 400 },
              filter: ["<=", ["get", "c"], ["step", ["zoom"], 2, 14, 3, 16, 4]],
              paint: { "text-color": "#4a463f", "text-halo-color": "#fff", "text-halo-width": 1.5 } },
            { id: "bldg-name", type: "symbol", source: "base", "source-layer": "bldg", minzoom: 15.5,
              filter: ["all", ["has", "nm"], [">=", ["get", "sa"], ["step", ["zoom"], 1500, 16.5, 300, 17.5, 0]]],
              layout: { ...vis(own), "text-field": ["get", "nm"], "text-font": ["sans"], "text-size": 11, "symbol-sort-key": ["-", 0, ["get", "sa"]], "text-max-width": 8, "text-padding": 4 },
              paint: { "text-color": "#6b6355", "text-halo-color": "rgba(255,255,255,0.9)", "text-halo-width": 1.5 } },
            { id: "shop", type: "circle", source: "base", "source-layer": "shops", minzoom: SHOW_SHOPS,
              paint: {
                "circle-radius": ["interpolate", ["linear"], ["zoom"], SHOW_SHOPS, 1.6, 15, 3.5, 17, 6, 19, 9],
                "circle-color": stColor,
                "circle-stroke-color": "#fff", "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], SHOW_SHOPS, 0, 15, 1, 17, 1.5],
              } },
            { id: "shop-sel", type: "circle", source: "base", "source-layer": "shops", filter: ["==", ["get", "id"], selRef.current],
              paint: { "circle-radius": 11, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#1c1d1f", "circle-stroke-width": 3 } },
            { id: "shop-name", type: "symbol", source: "base", "source-layer": "shops", minzoom: 17.5,
              layout: { "text-field": ["get", "n"], "text-font": ["sans"], "text-size": 11, "text-offset": [0, 1.1], "text-anchor": "top", "text-optional": true },
              paint: { "text-color": "#222", "text-halo-color": "#fff", "text-halo-width": 1.5 } },
            { id: "shop-sel-name", type: "symbol", source: "base", "source-layer": "shops", filter: ["==", ["get", "id"], selRef.current],
              layout: { "text-field": ["get", "n"], "text-font": ["sans"], "text-size": 15, "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 1.1, "text-justify": "auto" },
              paint: { "text-color": "#1c1d1f", "text-halo-color": "#f4f2ec", "text-halo-width": 3 } },
          ],
        },
      });
      map = m;
      m.touchZoomRotate.disableRotation();
      m.keyboard.disableRotation();
      // 구청 PC 화면용 +/- 버튼 (휠·핀치·더블클릭 확대는 사장님 지도와 같음)
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
      // 가게 점은 작다 → 누른 곳 주변(PC 12px·터치 22px)에서 가장 가까운 가게
      const touch = window.matchMedia("(pointer: coarse)").matches;
      const HIT = touch ? 22 : 12;
      const nearest = (pt: ML.Point) => {
        if (m.getZoom() < SHOW_SHOPS) return undefined;
        const layers = ["shop", ...["shop-spread", "marks-dot", "marks-sq"].filter((l) => m.getLayer(l))];
        const R = HIT + 60; // 펼친 점은 실제 좌표에서 최대 2칸쯤 떨어져 그려진다
        const fs = m.queryRenderedFeatures([[pt.x - R, pt.y - R], [pt.x + R, pt.y + R]], { layers });
        let best: ML.MapGeoJSONFeature | undefined, bd = HIT * HIT;
        const z = m.getZoom();
        for (const f of fs) {
          const q0 = m.project((f.geometry as GeoJSON.Point).coordinates as [number, number]);
          const [dx, dy] = slotOffsetPx(slotsRef.current.get(String(f.properties?.id ?? "")), z);
          const q = { x: q0.x + dx, y: q0.y + dy };
          const d = (q.x - pt.x) ** 2 + (q.y - pt.y) ** 2;
          if (d <= bd) { bd = d; best = f; }
        }
        return best;
      };
      const pop = new maplibregl.Popup({ closeButton: true, className: "bm-st", offset: 10, maxWidth: "260px" });
      m.on("click", (e) => {
        const f = nearest(e.point);
        if (!f) return;
        const id = String(f.properties?.id ?? "");
        if (knownRef.current.has(id)) {
          pop.remove();
          router.push(`/gu?shop=${encodeURIComponent(id)}`, { scroll: false });
          return;
        }
        // 판정 근거 자료(남현동 상세)가 없는 가게 — 이름·조례 상태만
        const fromTile = m.queryRenderedFeatures({ layers: ["shop"], filter: ["==", ["get", "id"], id] })[0];
        const pr = (fromTile?.properties ?? f.properties ?? {}) as Record<string, string>;
        const st = SEOUL_STATUS[pr.st as keyof typeof SEOUL_STATUS];
        const smp = SAMPLE_BY_ID.get(id);
        pop.setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
          .setHTML(`<b>${esc(pr.n || smp?.name || "가게")}</b>${st ? `<div>${esc(st.label)}</div>` : ""}${smp ? `<div class="muted">${smp.status === "filed" ? "야장 신고 완료" : "야장 신고 전"}</div>` : ""}<div class="muted">판정 근거 표는 남현동 시범 구역 가게에서 열립니다</div>`)
          .addTo(m);
      });
      m.on("mousemove", (e) => { m.getCanvas().style.cursor = nearest(e.point) ? "pointer" : ""; });
      let extras = false;
      const loadExtras = () => {
        if (extras) return; extras = true;
        for (const [id, f] of [["water", "seoul-water"], ["green", "seoul-green"]] as const)
          (m.getSource(id) as ML.GeoJSONSource | undefined)?.setData(`${origin}/boundary/${f}.geojson`);
      };
      if (own) { m.once("idle", loadExtras); setTimeout(loadExtras, 8000); }
      m.on("load", () => {
        mapRef.current = m; setReady(true);
        if (process.env.NODE_ENV !== "production") (window as unknown as { __gm?: unknown }).__gm = { map: m };
      });
    })();
    return () => { const mm = map; mapRef.current = null; setTimeout(() => mm?.remove(), 0); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 고른 가게가 바뀌면(?shop=) 테두리 강조를 옮기고 부드럽게 그 자리로
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    m.setFilter("shop-sel", ["==", ["get", "id"], selId]);
    m.setPaintProperty("shop-sel", "circle-translate", translateExpr(slotsRef.current.get(selId)) as ML.ExpressionSpecification);
    m.setFilter("shop-sel-name", ["==", ["get", "id"], selId]);
    m.easeTo({ center: [center[1], center[0]], zoom: Math.max(m.getZoom(), 16.5), duration: 500 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selId, ready]);

  // 야장 표시 — 사장님 지도와 같은 규칙: 신고 완료 = 초록 네모, 신고 전 = 주황 원 (예시 가게 + 이 브라우저 기록), 줌 17+ 신고 구역 면
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    const pos = new Map(SAMPLE_SHOPS.map((x) => [x.shopId, [x.lon, x.lat] as [number, number]]));
    const feats: GeoJSON.Feature[] = [];
    // 이 브라우저 기록이 예시보다 우선 (사장님 지도 T-230 과 같은 규칙) — 야장 해요를 끄면 예시 가게도 표시가 사라진다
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
    // 겹친 자리 가게 점은 원 레이어에서 빼고 펼친 그림(shop-spread)으로
    m.setFilter("shop", ["!", ["in", ["get", "id"], ["literal", [...ids, ...grouped]]]]);
    const SIZE = [0.16, 0.35, 0.6, 0.9]; // 줌 13·15·17·19 — 점 지름 2R ÷ 그림 20px
    const sizeExpr = ["interpolate", ["linear"], ["zoom"], 13, SIZE[0], 15, SIZE[1], 17, SIZE[2], 19, SIZE[3]] as ML.ExpressionSpecification;
    const off = iconOffsetExpr(slotsRef.current, SIZE) as ML.ExpressionSpecification;
    if (!m.getLayer("shop-spread")) {
      for (const [k, v] of Object.entries(SEOUL_STATUS)) if (!m.hasImage(`st-${k}`)) m.addImage(`st-${k}`, dotImage(v.color), { pixelRatio: 2 });
      if (!m.hasImage("dot-intent")) m.addImage("dot-intent", dotImage("#b07800"), { pixelRatio: 2 });
      m.addLayer({ id: "shop-spread", type: "symbol", source: "base", "source-layer": "shops", minzoom: SHOW_SHOPS,
        layout: { "icon-image": ["concat", "st-", ["get", "st"]], "icon-size": sizeExpr, "icon-offset": off, "icon-allow-overlap": true, "icon-ignore-placement": true } }, "shop-sel");
    }
    m.setFilter("shop-spread", ["all", ["in", ["get", "id"], ["literal", grouped]], ["!", ["in", ["get", "id"], ["literal", ids]]]]);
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
      m.addImage("sq-filed", g.getImageData(0, 0, n, n), { pixelRatio: 2 });
    }
    m.addLayer({ id: "marks-dot", type: "symbol", source: "marks", minzoom: SHOW_SHOPS, filter: ["==", ["get", "f"], 0],
      layout: { "icon-image": "dot-intent", "icon-size": sizeExpr, "icon-offset": off, "icon-allow-overlap": true, "icon-ignore-placement": true } }, "shop-sel");
    m.addLayer({ id: "marks-sq", type: "symbol", source: "marks", minzoom: SHOW_SHOPS, filter: ["==", ["get", "f"], 1],
      layout: { "icon-image": "sq-filed", "icon-size": sizeExpr, "icon-offset": off, "icon-allow-overlap": true, "icon-ignore-placement": true } }, "shop-sel");
  }, [ready, mine, pts, zones]);

  // 기록이 있는 가게의 바깥 구역 — 예시 구역 대신 기록대로(사장님 지도 T-226·230 과 같은 규칙). 신고 전 = 주황, 완료 = 초록
  useEffect(() => {
    const m = mapRef.current;
    if (!m || !ready) return;
    const recIds = new Set(mine.map((x) => x.shopId));
    const want = mine.filter(({ shopId, rec }) => yajangState(shopId, rec))
      .map(({ shopId, rec }) => ({ shopId, filed: !!rec.filed, area: readApply(shopId).area ?? (rec.filed ? rec.info?.outdoorArea ?? SAMPLE_BY_ID.get(shopId)?.outdoorArea ?? null : null) }))
      .filter((x) => x.area && (pts[x.shopId] || SAMPLE_BY_ID.has(x.shopId)));
    let alive = true;
    Promise.all(want.map(async (x) => {
      try { const r = await fetch(`/api/zone?id=${encodeURIComponent(x.shopId)}&area=${x.area}`); const j = await r.json() as { ring: [number, number][] | null }; return j.ring ? { id: x.shopId, area: x.area!, ring: j.ring, s: x.filed ? 1 : 0 } : null; } catch { return null; }
    })).then((got) => {
      if (!alive) return;
      const all = [...zones.filter((z) => !recIds.has(z.id)).map((z) => ({ ...z, s: 1 })), ...got.filter((z): z is Zone & { s: number } => !!z)];
      (m.getSource("zones") as ML.GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: all.map((z) => ({ type: "Feature", properties: { id: z.id, a: z.area, s: z.s }, geometry: { type: "Polygon", coordinates: [z.ring] } })) });
    });
    return () => { alive = false; };
  }, [ready, mine, pts, zones]);

  return <div ref={el} style={{ position: "absolute", inset: 0 }} data-testid="gu-map" />;
}
