// 내 가게(브라우저 기록) 신고한 바깥 구역 — 지도 면 그리기용 (T-226). 계산이 무거워 서버에서 하고 메모한다.
import { NextResponse } from "next/server";
import { byId } from "@/lib/shops";
import { outdoorZone } from "@/lib/roadfront";

const MEMO = new Map<string, [number, number][] | null>();

export async function GET(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("id") ?? "";
  const area = Number(u.searchParams.get("area"));
  const s = byId.get(id);
  if (!s || !(area > 0 && area <= 500)) return NextResponse.json({ ring: null }, { status: 200 });
  const key = `${id}:${area}`;
  if (!MEMO.has(key)) MEMO.set(key, outdoorZone(s.lon, s.lat, area));
  return NextResponse.json({ ring: MEMO.get(key) }, { headers: { "cache-control": "public, max-age=3600" } });
}
