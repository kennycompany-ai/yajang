// GET /api/doc?code=… — /gu 패널 안 서류 확인 결과 (T-216, 저장 없음)
import { docResult } from "@/lib/docresult";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const code = (new URL(req.url).searchParams.get("code") ?? "").trim().slice(0, 40);
  if (!code) return Response.json({ ok: false, reason: "번호를 넣어 주세요." });
  return Response.json(await docResult(code));
}
