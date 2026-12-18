import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { byId } from "@/lib/shops";
import { isKind } from "@/lib/report";

// 네이티브 form POST → 저장 → 303 (T-161)
// kind: yes_filed·yes_unfiled(야장 해요 + 신고 함/안 함) → 보고서 · no → 가게 화면 · start·end → back=report 면 보고서, 아니면 가게 화면
export async function POST(req: Request) {
  const f = await req.formData();
  const shopId = String(f.get("shopId") ?? "");
  const kind = String(f.get("kind") ?? "");
  const back = String(f.get("back") ?? "");
  if (!byId.has(shopId) || !isKind(kind)) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  await prisma.checkin.create({ data: { shopId, kind } });
  const base = `/shop/${encodeURIComponent(shopId)}`;
  let to: string;
  if (kind === "yes_filed" || kind === "yes_unfiled") to = `${base}/report?done=${kind}`;
  else if (kind === "no") to = `${base}?done=no`;
  else to = back === "report" ? `${base}/report?done=${kind}#checkin` : `${base}?done=${kind}`;
  // 상대 경로 Location — 방문자가 보낸 X-Forwarded-Host 로 다른 사이트로 보내지 않게
  return new Response(null, { status: 303, headers: { Location: to } });
}
