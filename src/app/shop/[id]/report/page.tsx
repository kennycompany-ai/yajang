// 옛 경로 — 할 일 화면은 5단계 화면(/apply)으로 흡수했다 (T-199).
// ?open=layout → ② 도면 · legal → ③ 허가 · minwon → ⑤ 지킬 것. 그 밖은 단계 없이 열어 신고 여부로 고른다(신고함 → ⑤).
import { redirect } from "next/navigation";

const STEP: Record<string, number> = { layout: 2, legal: 3, minwon: 5, ref: 5 };

export default async function ReportPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ open?: string }> }) {
  const { id } = await params;
  const { open } = await searchParams;
  const n = open ? STEP[open] : undefined;
  redirect(`/shop/${encodeURIComponent(decodeURIComponent(id))}/apply${n ? `?step=${n}` : ""}`);
}
