import { NextResponse } from "next/server";
import ords from "@/data/rules/ordinances.json";
import { extractRules, quoteFound } from "@/lib/extract";

// 「다시 추출」 — 실제 LLM 호출. 실패하면 클라이언트가 저장된 초안을 그대로 보여 준다.
// 공개 시연 URL 이라 과호출 방지: 자치구별 60초에 1회.
const last = new Map<string, number>();

export async function POST(req: Request) {
  const { gu } = (await req.json().catch(() => ({}))) as { gu?: string };
  const o = (ords as Record<string, { ordin: { name: string; articles: string[] } }>)[gu ?? ""];
  if (!o) return NextResponse.json({ error: "unknown gu" }, { status: 400 });
  const now = Date.now();
  if (now - (last.get(gu!) ?? 0) < 60_000) {
    return NextResponse.json({ error: "잠시 후 다시 눌러 주세요 (1분에 1회)" }, { status: 429 });
  }
  last.set(gu!, now);
  try {
    const d = await extractRules(o.ordin.name, o.ordin.articles);
    return NextResponse.json({
      ...d,
      check: d.rules.map((r) => quoteFound(r.quote, o.ordin.articles)),
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
