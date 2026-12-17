"use client";
// 전체 화면 지도 — 끌기·확대·필지 강조가 필요한 실시간 상호작용이라 클라이언트 컴포넌트 예외.
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type * as LT from "leaflet";
import "leaflet/dist/leaflet.css";

export type MapShop = {
  id: string; name: string; biz: string; lat: number; lon: number; st: string; addr: string;
  zones: string[]; head: string; basis: string; lic: string | null;
  land: { pnu: string; jibun: string; jimok: string; own: string; area: number; roads: { jibun: string; own: string }[]; note: string | null } | null;
};
type Mode = "zone" | "own";
type PProps = { j: string; jm: string; o: string; z: string; zn: string; a: number };

const ZONE: Record<string, { label: string; color: string }> = {
  il: { label: "일반주거지역", color: "#f6d860" },
  jeon: { label: "전용주거지역", color: "#e9a23b" },
  jun: { label: "준주거지역", color: "#f0a868" },
  sang: { label: "상업지역", color: "#ef8fb4" },
  nok: { label: "녹지지역", color: "#9fd8a4" },
  mix: { label: "두 용도지역에 걸침", color: "#c7b8ea" },
  etc: { label: "정보 없음", color: "#d9d9d9" },
};
const OWN: { key: string; label: string; color: string }[] = [
  { key: "구 소유", label: "구 소유", color: "#2f6fdb" },
  { key: "시 소유", label: "시 소유", color: "#7b4fd6" },
  { key: "국가 소유", label: "국가 소유", color: "#1d9bb2" },
  { key: "개인", label: "개인", color: "#f1e3c8" },
  { key: "공동", label: "공동 소유", color: "#e8d3a8" },
  { key: "법인", label: "법인", color: "#c9b79c" },
  { key: "기타", label: "종교단체·종중 등", color: "#cfcfcf" },
];
function ownColor(o: string) {
  if (o.startsWith("공동")) return "#e8d3a8";
  return OWN.find((x) => x.key === o)?.color ?? "#cfcfcf";
}
const ROAD = "#bfc3c9";

export default function BigMap({
  shops, status, counts, center, examples, area,
}: {
  shops: MapShop[]; status: Record<string, { label: string; color: string }>;
  counts: Record<string, number>; center: [number, number]; examples: string[]; area: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LT.Map | null>(null);
  const LRef = useRef<typeof LT | null>(null);
  const parcelsRef = useRef<LT.GeoJSON | null>(null);
  const hiRef = useRef<LT.LayerGroup | null>(null);
  const markers = useRef(new Map<string, LT.CircleMarker>());
  const [mode, setMode] = useState<Mode>("zone");
  const [sel, setSel] = useState<MapShop | null>(null);
  const [q, setQ] = useState("");
  const [top, setTop] = useState(50);
  const [ready, setReady] = useState(false);

  const hits = useMemo(() => {
    const t = q.replace(/\s+/g, "").toLowerCase();
    if (!t) return [];
    return shops.filter((s) => (s.name + s.addr + s.biz).replace(/\s+/g, "").toLowerCase().includes(t)).slice(0, 8);
  }, [q, shops]);

  // 지도 1회 생성
  useEffect(() => {
    const h = document.querySelector("header") as HTMLElement | null;
    if (h) setTop(h.offsetHeight);
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current) return;
      LRef.current = L;
      const map = L.map(el.current, { preferCanvas: true, zoomControl: false }).setView(center, 17);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      mapRef.current = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
      map.createPane("parcels").style.zIndex = "350";
      map.createPane("hi").style.zIndex = "390";

      const gj = await fetch("/data/namhyeon-parcels.geojson").then((r) => r.json());
      if (cancelled) return;
      parcelsRef.current = L.geoJSON(gj, {
        pane: "parcels",
        style: () => ({}),
        onEachFeature: (f, layer) => {
          const p = f.properties as PProps;
          layer.bindTooltip(
            `<b>${p.j}</b> · ${p.jm} · ${Math.round(p.a)}㎡<br>${p.zn || "용도지역 정보 없음"}<br>소유: ${p.o}`,
            { sticky: true, direction: "top", opacity: 0.95 },
          );
        },
      }).addTo(map);
      hiRef.current = L.layerGroup().addTo(map);

      for (const s of shops) {
        const ex = examples.includes(s.id);
        const m = L.circleMarker([s.lat, s.lon], {
          radius: ex ? 8 : 6, color: "#fff", weight: 1.5,
          fillColor: status[s.st]?.color ?? "#999", fillOpacity: 0.95,
        }).addTo(map);
        m.bindTooltip(s.name, { direction: "top", offset: [0, -4] });
        m.on("click", () => setSel(s));
        markers.current.set(s.id, m);
      }
      map.on("click", () => setSel(null));
      setReady(true);
    })();
    return () => { cancelled = true; mapRef.current?.remove(); mapRef.current = null; markers.current.clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 배경 색칠 방식 전환
  useEffect(() => {
    const g = parcelsRef.current;
    if (!g) return;
    g.setStyle((f) => {
      const p = f?.properties as PProps;
      const road = p.jm === "도로";
      const fill = mode === "zone" ? (road ? ROAD : ZONE[p.z]?.color ?? "#ddd") : ownColor(p.o);
      return { color: "#666", weight: 0.5, opacity: 0.5, fillColor: fill, fillOpacity: mode === "zone" ? (road ? 0.35 : 0.45) : 0.6 };
    });
  }, [mode, ready]);

  // 선택한 가게의 땅·맞닿은 도로 강조
  useEffect(() => {
    const L = LRef.current, g = parcelsRef.current, hi = hiRef.current, map = mapRef.current;
    if (!L || !g || !hi || !map) return;
    hi.clearLayers();
    markers.current.forEach((m, id) => m.setStyle({ color: id === sel?.id ? "#111" : "#fff", weight: id === sel?.id ? 3 : 1.5 }));
    if (!sel?.land) return;
    const want = new Map<string, string>([[sel.land.jibun, "own"], ...sel.land.roads.map((r) => [r.jibun, "road"] as [string, string])]);
    const bounds = L.latLngBounds([[sel.lat, sel.lon], [sel.lat, sel.lon]]);
    g.eachLayer((ly) => {
      const f = (ly as LT.Polygon).feature as GeoJSON.Feature;
      const kind = want.get((f.properties as PProps).j);
      if (!kind) return;
      const shape = L.geoJSON(f, {
        pane: "hi", interactive: false,
        style: kind === "own"
          ? { color: "#111", weight: 3, fillOpacity: 0 }
          : { color: "#2f6fdb", weight: 3, dashArray: "6 4", fillColor: "#2f6fdb", fillOpacity: 0.15 },
      }).addTo(hi);
      bounds.extend(shape.getBounds());
    });
    map.fitBounds(bounds.pad(0.6), { maxZoom: 19 });
  }, [sel]);

  const pick = (s: MapShop) => { setSel(s); setQ(""); };

  return (
    <div ref={box} className="bm" style={{ top }}>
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
        <div className="bm-lh">{mode === "zone" ? "바탕 = 토지이용계획 용도지역" : "바탕 = 토지소유 구분"}</div>
        {mode === "zone"
          ? (["il", "jun", "sang", "nok", "mix"] as const).map((k) => (
              <div key={k}><i className="sq" style={{ background: ZONE[k].color }} />{ZONE[k].label}</div>
            )).concat(<div key="road"><i className="sq" style={{ background: ROAD }} />도로(지목)</div>)
          : OWN.map((o) => <div key={o.key}><i className="sq" style={{ background: o.color }} />{o.label}</div>)}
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
              <h3>가게 자리 땅</h3>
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
