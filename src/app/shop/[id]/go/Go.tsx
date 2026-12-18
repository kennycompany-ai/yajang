"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { answer, type AnswerKind } from "@/lib/owner-store";

/** yes_* → 내 보고서, no → 가게 화면 */
export const nextOf = (shopId: string, kind: AnswerKind) =>
  kind === "no" ? `/shop/${encodeURIComponent(shopId)}?done=no` : `/shop/${encodeURIComponent(shopId)}/profile?from=ask`;

export default function Go({ shopId, kind }: { shopId: string; kind: AnswerKind }) {
  const router = useRouter();
  useEffect(() => {
    answer(shopId, kind); // 저장이 막혀도 이동은 한다
    router.replace(nextOf(shopId, kind));
  }, [shopId, kind, router]);
  return <main className="wrap"><p style={{ fontSize: 18 }}>저장하고 넘어가는 중이에요…</p></main>;
}
