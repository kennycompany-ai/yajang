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
  const back = new URL(`/shop/${encodeURIComponent(shopId)}?done=${kind}`, publicBase(req));
  return NextResponse.redirect(back, 303);
}

function publicBase(req: Request): string {
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
