import { NextResponse } from "next/server";
import { byId } from "@/lib/shops";
import { isKind } from "@/lib/report";

// 네이티브 form POST → 303. 서버 저장 없음 (T-159 §10: 사장님 기록은 브라우저 owner-store 에만).
// yes_* 는 가게 정보 화면이 ?ans= 를 받아 브라우저에 기록한다 — web 폼이 owner-store 로 바뀐 뒤에도 옛 링크가 깨지지 않게 남겨 둔다.
// kind: yes_filed·yes_unfiled(야장 해요 + 신고 함/안 함) → 보고서 · no → 가게 화면 · start·end → back=report 면 보고서, 아니면 가게 화면
export async function POST(req: Request) {
  const f = await req.formData();
  const shopId = String(f.get("shopId") ?? "");
  const kind = String(f.get("kind") ?? "");
  const back = String(f.get("back") ?? "");
  if (!byId.has(shopId) || !isKind(kind)) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const base = `/shop/${encodeURIComponent(shopId)}`;
  let to: string;
  if (kind === "yes_filed" || kind === "yes_unfiled") to = `${base}/profile?from=ask&ans=${kind}`;
  else if (kind === "no") to = `${base}?done=no`;
  else to = back === "report" ? `${base}/report?done=${kind}#checkin` : `${base}?done=${kind}`;
  // 상대 경로 Location — 방문자가 보낸 X-Forwarded-Host 로 다른 사이트로 보내지 않게
  return new Response(null, { status: 303, headers: { Location: to } });
}
