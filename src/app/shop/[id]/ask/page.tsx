// 옛 경로 — 「야장 신청 체크리스트」는 5단계 화면(/apply)으로 옮겼다 (T-199). ① 사전 점검부터 연다.
import { redirect } from "next/navigation";

export default async function AskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/shop/${encodeURIComponent(decodeURIComponent(id))}/apply?step=1`);
}
