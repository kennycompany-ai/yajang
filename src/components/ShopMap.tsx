"use client";
// 지도는 끌기·확대가 필요한 실시간 상호작용이라 클라이언트 컴포넌트 예외.
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

type Pt = { id: string; name: string; lat: number; lon: number; st: string };

const COLOR: Record<string, string> = {
  limit23: "#e4572e", limit22: "#a4161a", limit23est: "#f3a712", free: "#2a9d8f", unknown: "#8d99ae",
};

export default function ShopMap({
  points, center, zoom = 17, focus = [], dim = false, height = 420, checked = [], link = "shop",
}: {
  points: Pt[]; center: [number, number]; zoom?: number; focus?: string[]; dim?: boolean; height?: number; checked?: string[]; link?: "shop" | "gu";
}) {
  const el = useRef<HTMLDivElement>(null);
  const key = JSON.stringify([focus, dim, checked]);
  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    (async () => {
      const L = (await import("leaflet")).default;
      if (!el.current) return;
      map = L.map(el.current, { scrollWheelZoom: false, preferCanvas: true }).setView(center, zoom); // 점 190개를 canvas 한 장에 (T-221)
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: "© OpenStreetMap",
      }).addTo(map);
      const fset = new Set(focus);
      const cset = new Set(checked);
      for (const p of points) {
        const isF = fset.has(p.id);
        const faded = dim && fset.size > 0 && !isF;
        const m = L.circleMarker([p.lat, p.lon], {
          radius: isF ? 10 : 6,
          color: cset.has(p.id) ? "#111" : "#fff",
          weight: cset.has(p.id) ? 3 : 1,
          fillColor: COLOR[p.st] ?? "#999",
          fillOpacity: faded ? 0.15 : 0.9,
          opacity: faded ? 0.2 : 1,
        }).addTo(map);
        if (isF) m.bindTooltip(p.name, { permanent: fset.size <= 2, direction: "top" });
        else m.once("mouseover", () => m.bindTooltip(p.name, { direction: "top" }).openTooltip()); // 툴팁은 처음 올릴 때 만든다
        m.on("click", () => { window.location.href = link === "gu" ? `/gu?shop=${encodeURIComponent(p.id)}` : `/shop/${encodeURIComponent(p.id)}`; });
      }
    })();
    return () => { map?.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <div ref={el} style={{ height, width: "100%", borderRadius: 12, zIndex: 0 }} />;
}
