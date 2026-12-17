"use client";
// 전체 화면 지도 — 끌기·확대·필지 강조가 필요한 실시간 상호작용이라 클라이언트 컴포넌트 예외.
// 바탕 = 우리 서버가 공공 SHP(필지·건물·도로명주소 도로구간)로 구운 벡터 타일(/tiles). 외부 지도 서버 없음.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type * as ML from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

export type MapShop = {
  id: string; name: string; biz: string; lat: number; lon: number; st: string; addr: string;
  zones: string[]; head: string; basis: string; lic: string | null;
  land: {
    pnu: string; jibun: string; jimok: string; own: string; area: number;
    roads: { jibun: string; own: string }[]; note: string | null; geo: GeoJSON.Geometry[];
  } | null;
};
type Mode = "zone" | "own";

const ZONE: [string, string, string][] = [
  ["il", "일반주거지역", "#f6d860"],
  ["jeon", "전용주거지역", "#e9a23b"],
  ["jun", "준주거지역", "#f0a868"],
  ["sang", "상업지역", "#ef8fb4"],
  ["gong", "공업지역", "#b9a3d9"],
  ["nok", "녹지지역", "#a8dcab"],
  ["mix", "두 용도지역에 걸침", "#d6cfe6"],
];
const OWN: [string, string, string][] = [
  ["구 소유", "구 소유", "#2f6fdb"],
  ["시 소유", "시 소유", "#7b4fd6"],
  ["국가 소유", "국가 소유", "#1d9bb2"],
  ["개인", "개인", "#f1e3c8"],
  ["공동 소유", "공동 소유", "#e8d3a8"],
  ["법인", "법인", "#c9b79c"],
];
const ROAD = "#ffffff";
const WATER = "#b7d3e6";

function fillExpr(mode: Mode): ML.ExpressionSpecification {
  if (mode === "zone") {
    return ["case", ["==", ["get", "jm"], "도로"], ROAD, ["in", ["get", "jm"], ["literal", ["하천", "유지"]]], WATER,
      ["match", ["get", "z"], ...ZONE.flatMap(([k, , c]) => [k, c]), "#e4e1da"]] as unknown as ML.ExpressionSpecification;
  }
  return ["case", ["in", ["get", "jm"], ["literal", ["하천", "유지"]]], WATER, ["match", ["get", "o"], ...OWN.flatMap(([k, , c]) => [k, c]), "#dcdcdc"]] as unknown as ML.ExpressionSpecification;
}

export default function BigMap({
  shops, status, counts, center, examples,
}: {
  shops: MapShop[]; status: Record<string, { label: string; color: string }>;
  counts: Record<string, number>; center: [number, number]; examples: string[]; area?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<ML.Map | null>(null);
  const [mode, setMode] = useState<Mode>("zone");
  const [sel, setSel] = useState<MapShop | null>(null);
  const [q, setQ] = useState("");
  const [top, setTop] = useState(50);
  const [ready, setReady] = useState(false);
  const byId = useMemo(() => new Map(shops.map((s) => [s.id, s])), [shops]);

  const hits = useMemo(() => {
    const t = q.replace(/\s+/g, "").toLowerCase();
    if (!t) return [];
    return shops.filter((s) => (s.name + s.addr + s.biz).replace(/\s+/g, "").toLowerCase().includes(t)).slice(0, 8);
  }, [q, shops]);

  useEffect(() => {
    const h = document.querySelector("header") as HTMLElement | null;
    if (h) setTop(h.offsetHeight);
    let map: ML.Map | undefined;
    (async () => {
      const maplibregl = await import("maplibre-gl");
      // 번들러가 worker 상대경로를 못 찾아서, public 에 둔 같은 버전 worker 를 지정 (maplibre-gl 6.22.0)
      maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (!el.current) return;
      const origin = window.location.origin;
      const m = new maplibregl.Map({
        container: el.current,
        center: [center[1], center[0]], zoom: 16.5, minZoom: 9.5, maxZoom: 19,
        maxBounds: [[126.45, 37.28], [127.45, 37.85]],
        localIdeographFontFamily: "'Noto Sans KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
        attributionControl: { compact: true, customAttribution: "바탕: 국토교통부 토지소유·GIS건물통합정보, 행정안전부 도로명주소 도로구간" },
        style: {
          version: 8,
          glyphs: `${origin}/fonts/{fontstack}/{range}.pbf`,
          sources: {
            base: { type: "vector", tiles: [`${origin}/tiles/{z}/{x}/{y}`], minzoom: 10, maxzoom: 16 },
            shops: {
              type: "geojson",
              data: { type: "FeatureCollection", features: shops.map((s) => ({
                type: "Feature", geometry: { type: "Point", coordinates: [s.lon, s.lat] },
                properties: { id: s.id, name: s.name, st: s.st, ex: examples.includes(s.id) ? 1 : 0 },
              })) },
            },
            hi: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
            // 서울·구 경계 — 토지소유 필지를 구별로 합쳐 만든 것 (data-pipeline/build_boundary.py)
            seoul: { type: "geojson", data: `${origin}/boundary/seoul.geojson` },
            mask: { type: "geojson", data: `${origin}/boundary/seoul-mask.geojson` },
            gu: { type: "geojson", data: `${origin}/boundary/seoul-gu.geojson` },
            water: { type: "geojson", data: `${origin}/boundary/seoul-water.geojson` },
            gulabel: { type: "geojson", data: `${origin}/boundary/seoul-gu-label.geojson` },
          },
          layers: [
            { id: "bg", type: "background", paint: { "background-color": "#dedad2" } },
            { id: "seoul-fill", type: "fill", source: "seoul", paint: { "fill-color": "#f7f5f0" } },
            { id: "water", type: "fill", source: "water", paint: { "fill-color": "#b7d3e6" } },
            { id: "parcel-fill", type: "fill", source: "base", "source-layer": "parcels",
              paint: { "fill-color": fillExpr("zone"), "fill-opacity": 0.55 } },
            { id: "parcel-line", type: "line", source: "base", "source-layer": "parcels", minzoom: 15,
              paint: { "line-color": "#8a8478", "line-width": ["interpolate", ["linear"], ["zoom"], 15, 0.2, 18, 0.8], "line-opacity": 0.6 } },
            { id: "bldg", type: "fill", source: "base", "source-layer": "bldg", minzoom: 14,
              paint: { "fill-color": "#cfc9bd", "fill-opacity": 0.55, "fill-outline-color": "#a59e90" } },
            { id: "road-line", type: "line", source: "base", "source-layer": "roads",
              filter: ["<=", ["get", "c"], ["step", ["zoom"], 2, 13, 3, 15, 4]],
              paint: { "line-color": "#ffffff", "line-opacity": 0.9,
                "line-width": ["interpolate", ["linear"], ["zoom"], 10, ["match", ["get", "c"], 1, 2, 2, 1.5, 0.5], 17, ["match", ["get", "c"], 1, 14, 2, 10, 3, 6, 3]] } },
            { id: "mask", type: "fill", source: "mask", paint: { "fill-color": "#dedad2", "fill-opacity": 0.92 } },
            { id: "gu-line", type: "line", source: "gu",
              paint: { "line-color": "#6b655a", "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.8, 15, 1.6], "line-dasharray": [3, 2], "line-opacity": 0.8 } },
            { id: "seoul-line", type: "line", source: "seoul",
              paint: { "line-color": "#2f2b25", "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 15, 4] } },
            { id: "hi-fill", type: "fill", source: "hi", filter: ["==", ["get", "k"], "road"], paint: { "fill-color": "#2f6fdb", "fill-opacity": 0.18 } },
            { id: "hi-road", type: "line", source: "hi", filter: ["==", ["get", "k"], "road"], paint: { "line-color": "#2f6fdb", "line-width": 3, "line-dasharray": [2, 1.5] } },
            { id: "hi-own", type: "line", source: "hi", filter: ["==", ["get", "k"], "own"], paint: { "line-color": "#111", "line-width": 3.5 } },
            { id: "road-name", type: "symbol", source: "base", "source-layer": "roads",
              filter: ["<=", ["get", "c"], ["step", ["zoom"], 2, 14, 3, 16, 4]],
              layout: { "symbol-placement": "line", "text-field": ["get", "n"], "text-font": ["sans"],
                "text-size": ["interpolate", ["linear"], ["zoom"], 12, 10, 18, 14], "symbol-spacing": 400 },
              paint: { "text-color": "#4a463f", "text-halo-color": "#fff", "text-halo-width": 1.5 } },
            { id: "gu-name", type: "symbol", source: "gulabel", maxzoom: 14,
              layout: { "text-field": ["get", "name"], "text-font": ["sans"], "text-size": ["interpolate", ["linear"], ["zoom"], 10, 12, 13, 16] },
              paint: { "text-color": "#3a362f", "text-halo-color": "#fff", "text-halo-width": 2 } },
            { id: "shop", type: "circle", source: "shops",
              paint: {
                "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 2.5, 16, ["case", ["==", ["get", "ex"], 1], 8, 6], 19, 10],
                "circle-color": ["match", ["get", "st"], ...Object.entries(status).flatMap(([k, v]) => [k, v.color]), "#999"] as unknown as ML.ExpressionSpecification,
                "circle-stroke-color": "#fff", "circle-stroke-width": 1.5,
              } },
            { id: "shop-name", type: "symbol", source: "shops", minzoom: 17.5,
              layout: { "text-field": ["get", "name"], "text-font": ["sans"], "text-size": 11, "text-offset": [0, 1.1], "text-anchor": "top", "text-optional": true },
              paint: { "text-color": "#222", "text-halo-color": "#fff", "text-halo-width": 1.5 } },
          ],
        },
      });
      map = m;
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
      m.on("click", "shop", (e) => {
        const id = e.features?.[0]?.properties?.id as string | undefined;
        const s = id ? byId.get(id) : undefined;
        if (s) { setSel(s); e.preventDefault(); }
      });
      m.on("click", (e) => { if (!e.defaultPrevented) setSel(null); });
      m.on("mouseenter", "shop", () => { m.getCanvas().style.cursor = "pointer"; });
      m.on("mouseleave", "shop", () => { m.getCanvas().style.cursor = ""; });
      const tip = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: "bm-tip", offset: 8 });
      m.on("zoomstart", () => tip.remove());
      m.on("mousemove", (e) => {
        const f = m.queryRenderedFeatures(e.point, { layers: ["shop", "parcel-fill"] });
        const shop = f.find((x) => x.layer.id === "shop");
        const p = f.find((x) => x.layer.id === "parcel-fill");
        if (shop) tip.setLngLat(e.lngLat).setHTML(`<b>${shop.properties.name}</b>`).addTo(m);
        else if (p && m.getZoom() >= 15) {
          const z = ZONE.find(([k]) => k === p.properties.z)?.[1] ?? "용도지역 정보 없음";
          tip.setLngLat(e.lngLat).setHTML(`<b>${p.properties.j}</b> · ${p.properties.jm}<br>${z}<br>소유: ${p.properties.o}`).addTo(m);
        } else tip.remove();
      });
      m.on("load", () => { mapRef.current = m; setReady(true); });
    })();
    return () => { map?.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (map) map.setPaintProperty("parcel-fill", "fill-color", fillExpr(mode));
    if (map) map.setPaintProperty("parcel-fill", "fill-opacity", mode === "zone" ? 0.55 : 0.7);
  }, [mode, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const src = map.getSource("hi") as ML.GeoJSONSource;
    const geo = sel?.land?.geo ?? [];
    src.setData({ type: "FeatureCollection", features: geo.map((g, i) => ({ type: "Feature", geometry: g, properties: { k: i === 0 ? "own" : "road" } })) });
    if (!sel) return;
    let [w, s, e, n] = [sel.lon, sel.lat, sel.lon, sel.lat];
    const walk = (c: unknown): void => {
      if (Array.isArray(c) && typeof c[0] === "number") { const [x, y] = c as number[]; w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
      else if (Array.isArray(c)) c.forEach(walk);
    };
    geo.slice(0, 1).forEach((g) => walk((g as GeoJSON.Polygon).coordinates));
    const pad = window.innerWidth > 640 ? { top: 80, bottom: 80, left: 80, right: 420 } : { top: 80, bottom: window.innerHeight * 0.6, left: 40, right: 40 };
    map.fitBounds([[w, s], [e, n]], { padding: pad, maxZoom: 18.5, duration: 600 });
  }, [sel, ready]);

  const pick = (s: MapShop) => { setSel(s); setQ(""); };

  return (
    <div className="bm" style={{ top }}>
      <div ref={el} className="bm-map" />

      <div className="bm-search">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="가게 이름·주소 찾기 (예: 치킨)" />
        {hits.length > 0 && (
          <div className="bm-hits">
            {hits.map((s) => (
              <button key={s.id} onClick={() => pick(s)}>
                <i style={{ background: status[s.st]?.color }} /> <b>{s.name}</b> <span>{s.addr}</span>
              </button>
            ))}
          </div>
        )}
        <div className="bm-mode">
          <button className={mode === "zone" ? "on" : ""} onClick={() => setMode("zone")}>용도지역</button>
          <button className={mode === "own" ? "on" : ""} onClick={() => setMode("own")}>땅 소유</button>
        </div>
      </div>

      <div className="bm-legend">
        <div className="bm-lh">가게 ({shops.length}곳 · 조례 판정)</div>
        {(["limit23", "limit22", "free", "limit23est", "unknown"] as const).filter((k) => counts[k]).map((k) => (
          <div key={k}><i className="dot" style={{ background: status[k].color }} />{status[k].label} <b>{counts[k]}</b></div>
        ))}
        <div className="bm-lh">{mode === "zone" ? "바탕 = 용도지역 (서울 전체)" : "바탕 = 땅 소유 (서울 전체)"}</div>
        {(mode === "zone" ? ZONE.filter(([k]) => k !== "jeon") : OWN).map(([k, label, c]) => (
          <div key={k}><i className="sq" style={{ background: c }} />{label}</div>
        ))}
      </div>

      {sel && (
        <aside className="bm-panel">
          <button className="bm-x" onClick={() => setSel(null)} aria-label="닫기">×</button>
          <div className="bm-tag" style={{ background: status[sel.st]?.color }}>{status[sel.st]?.label}</div>
          <h2>{sel.name}</h2>
          <p className="muted">{sel.biz} · {sel.addr}</p>
          <p className="bm-head">{sel.head}</p>
          <p className="muted">{sel.basis}</p>
          {sel.land && (
            <>
              <h3>가게 자리 땅 <span className="muted">(검은 선)</span></h3>
              <dl>
                <dt>지번</dt><dd>남현동 {sel.land.jibun} ({sel.land.jimok}, {Math.round(sel.land.area)}㎡)</dd>
                <dt>소유</dt><dd>{sel.land.own}</dd>
                <dt>용도지역</dt><dd>{sel.zones.join(" · ") || "-"}</dd>
              </dl>
              <h3>맞닿은 도로 <span className="muted">(파란 점선 = 그 도로 필지 전체)</span></h3>
              {sel.land.roads.length === 0 ? <p className="muted">1m 안에 맞닿은 도로 필지 없음</p> : (
                <dl>{sel.land.roads.map((r) => (<Fragment key={r.jibun}><dt>{r.jibun}</dt><dd>{r.own}</dd></Fragment>))}</dl>
              )}
              {sel.land.note && <p className="bm-note">{sel.land.note}</p>}
              <p className="muted small">가게 앞 바깥 자리에 쓸 땅의 후보입니다. 실제 사용 권한은 구청 확인이 필요합니다.</p>
            </>
          )}
          <a className="btn" href={`/shop/${encodeURIComponent(sel.id)}`}>근거 조문·자세히 →</a>
        </aside>
      )}
    </div>
  );
}
