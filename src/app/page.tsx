import BigMap from "@/components/BigMap";
import { byId, EXAMPLE_IDS, shops } from "@/lib/shops";
import { getSettings, vworldKey } from "@/lib/settings";
import { SAMPLE_SHOPS } from "@/lib/samples";
import { outdoorZone } from "@/lib/roadfront";

export const dynamic = "force-dynamic";

// 예시 신고 완료 가게의 바깥 구역 — 서버가 뜬 뒤 한 번만 계산 (T-204: 요청마다 12곳 × 0.7초였음)
type Zone = { id: string; area: number; ring: [number, number][] };
let ZONES: Zone[] | null = null;
function sampleZones(): Zone[] {
  ZONES ??= SAMPLE_SHOPS.filter((x) => x.status === "filed")
    .map((x) => ({ id: x.shopId, area: x.outdoorArea, ring: outdoorZone(x.lon, x.lat, x.outdoorArea) }))
    .filter((z): z is Zone => !!z.ring);
  return ZONES;
}

// 메인 = 큰 지도. 대표 사례(사당역 인근 남현동 21C치킨)가 선택된 채 열리고, 21m 옆 가게와 비교할 수 있다
export default async function Home() {
  const s = await getSettings();
  const [a, b] = EXAMPLE_IDS;
  const first = byId.get(a)!;
  return (
    <BigMap
      detailIds={shops.map((x) => x.id)}
      center={[first.lat, first.lon]}
      vworldKey={vworldKey()}
      defaultBasemap={s.basemap}
      pair={{ [a]: b, [b]: a }}
      zones={sampleZones()}
      pts={Object.fromEntries(shops.map((x) => [x.id, [x.lon, x.lat] as [number, number]]))}
    />
  );
}
