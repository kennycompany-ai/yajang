import BigMap, { type MapShop } from "@/components/BigMap";
import { data, EXAMPLE_IDS, shops, STATUS, verdict } from "@/lib/shops";

export const metadata = { title: "지도 — 야장 길잡이" };

export default function MapPage() {
  const list: MapShop[] = shops.map((s) => {
    const v = verdict(s);
    const { geo: _g, ...land } = s.land ?? ({} as NonNullable<typeof s.land>);
    void _g;
    return {
      id: s.id, name: s.name, biz: s.biz, lat: s.lat, lon: s.lon, st: s.st,
      addr: s.addr.replace("서울특별시 관악구 ", "").replace(/\s*\(.*\)$/, ""),
      zones: s.zones, head: v.head, basis: v.basis, lic: s.lic_ymd,
      land: s.land ? land : null,
    };
  });
  const status = Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, { label: v.short, color: v.color }]));
  return (
    <BigMap
      shops={list}
      status={status}
      counts={data.counts}
      center={[37.4759, 126.9785]}
      examples={EXAMPLE_IDS}
      area={data.area.name}
    />
  );
}
