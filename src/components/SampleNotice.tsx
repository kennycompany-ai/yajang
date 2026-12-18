// 이 브라우저에 그 가게 기록이 있으면 숨긴다 — 기록 상태는 「내 가게 — …」 줄이 보여 준다 (T-230)
// 미리 넣어 둔 가게의 야장 상태 한 줄 (T-174·182) — 「야장 신고 완료」 / 「야장 해요 · 신고 전」
"use client";
import { SAMPLE_BY_ID } from "@/lib/samples";
import { useShop } from "@/lib/use-owner-store";

export default function SampleNotice({ shopId }: { shopId: string }) {
  const s = SAMPLE_BY_ID.get(shopId);
  const { rec } = useShop(shopId);
  if (!s || rec) return null;
  return (
    <p className="filed-note" data-testid="sample-note">
      <span className={`mk st${s.status === "filed" ? " sq" : " intent"}`} />
      {s.status === "filed" ? <><b>야장 신고 완료</b> · 바깥 {s.outdoorArea}㎡{s.filedAt ? ` · ${s.filedAt}` : ""}</> : <b>야장 해요 · 신고 전</b>}
    </p>
  );
}
