import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { byId } from "@/lib/shops";

// 네이티브 form POST → 저장 → 가게 화면으로 303
export async function POST(req: Request) {
  const f = await req.formData();
  const shopId = String(f.get("shopId") ?? "");
  const kind = String(f.get("kind") ?? "");
  if (!byId.has(shopId) || (kind !== "start" && kind !== "end")) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  await prisma.checkin.create({ data: { shopId, kind } });
  // 상대 경로 Location — 방문자가 보낸 X-Forwarded-Host 로 다른 사이트로 보내지 않게
  return new Response(null, { status: 303, headers: { Location: `/shop/${encodeURIComponent(shopId)}?done=${kind}` } });
}

