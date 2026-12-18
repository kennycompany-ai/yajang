// 골목 레이더 5분 새로고침 — 가게 하나의 지금 값(JSON). 키·원본 응답은 내보내지 않는다.
import { NextResponse } from "next/server";
import { liveOf } from "@/lib/live";
import { getShopAny } from "@/lib/shops";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const shop = await getShopAny(decodeURIComponent(id));
  if (!shop) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(await liveOf(shop.lat, shop.lon), { headers: { "cache-control": "no-store" } });
}
