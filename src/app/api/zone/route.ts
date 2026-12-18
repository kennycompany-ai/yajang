// 내 가게(브라우저 기록) 신고한 바깥 구역 — 지도 면 그리기용 (T-226). 계산이 무거워 서버에서 하고 메모한다.
import { NextResponse } from "next/server";
import { byId } from "@/lib/shops";
import { zonesOf } from "@/lib/roadfront";
import { SAMPLE_SHOPS } from "@/lib/samples";

const MEMO = new Map<string, [number, number][] | null>();

export async function GET(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("id") ?? "";
  const area = Number(u.searchParams.get("area"));
  const s = byId.get(id);
  if (!s || !(area > 0 && area <= 500)) return NextResponse.json({ ring: null }, { status: 200 });
  const key = `${id}:${area}`;
  if (!MEMO.has(key)) {
    // 같은 건물(같은 좌표) 예시 신고 가게와 겹치지 않게 지도와 같은 나란히 배치(zonesOf)로 계산 (T-231)
    const k6 = (lon: number, lat: number) => `${lon.toFixed(6)},${lat.toFixed(6)}`;
    const sibs = SAMPLE_SHOPS.filter((x) => x.status === "filed" && k6(x.lon, x.lat) === k6(s.lon, s.lat))
      .map((x) => ({ id: x.shopId, lon: x.lon, lat: x.lat, area: x.shopId === id ? area : x.outdoorArea }));
    const list = sibs.some((x) => x.id === id) ? sibs : [...sibs, { id, lon: s.lon, lat: s.lat, area }];
    MEMO.set(key, zonesOf(list).find((z) => z.id === id)?.ring ?? null);
  }
  return NextResponse.json({ ring: MEMO.get(key) }, { headers: { "cache-control": "public, max-age=3600" } });
}
