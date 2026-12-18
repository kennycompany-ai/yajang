// 「야장 해요 / 신고 여부」 저장 후 이동 (T159 §10) — 서버 저장 없음. 이 브라우저(localStorage)에만 남기고 다음 화면으로.
// 버튼은 그냥 링크(/shop/{id}/go?kind=…) — 저장·이동은 Go 가 한다.
import { notFound } from "next/navigation";
import { getShopAny } from "@/lib/shops";
import Go from "./Go";

export default async function GoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string }> }) {
  const { id } = await params;
  const { kind } = await searchParams;
  const s = await getShopAny(decodeURIComponent(id));
  if (!s || (kind !== "yes_filed" && kind !== "yes_unfiled" && kind !== "no")) notFound();
  return <Go shopId={s.id} kind={kind} />;
}
