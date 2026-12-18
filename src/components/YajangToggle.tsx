"use client";
// 「야장 해요」 (Kenny 지시) — 내 가게에서 바깥 영업을 하겠다는 표시. 상태 3단계: 내 가게 → 야장 해요 → 신고 완료.
// 켜면 yajang=yes(신고 전): 지도 주황 원·알림 시작·구청 집계. 신고 완료(filed)는 체크리스트의 「구청 신고를 마쳤어요」에서만.
import { useState } from "react";
import { patchShop } from "@/lib/owner-store";
import { useShop } from "@/lib/use-owner-store";

export default function YajangToggle({ shopId, name }: { shopId: string; name: string }) {
  const { rec } = useShop(shopId);
  const [toast, setToast] = useState(false);
  if (!rec) return null;
  const on = rec.yajang === "yes";
  if (on && rec.filed) return <p className="yj-state filed" data-testid="yajang-state">✓ 야장 해요 · 신고 완료</p>;
  const toggle = () => {
    if (on) {
      if (!window.confirm(`「${name}」 야장 해요를 끌까요?`)) return;
      patchShop(shopId, { yajang: null, filed: null });
    } else {
      patchShop(shopId, { yajang: "yes", filed: false, name: rec.name ?? name });
      setToast(true); setTimeout(() => setToast(false), 3500);
    }
  };
  return (
    <>
      <button type="button" className={`yj-toggle${on ? " on" : ""}`} aria-pressed={on} onClick={toggle} data-testid="yajang-toggle">
        <span className="yj-dot" aria-hidden="true" />{on ? "✓ 야장 해요 · 신고 전" : "야장 해요"}
      </button>
      {toast && <p className="save-toast" role="status">야장 해요로 표시했어요 — 지도에 주황 원, 영업 알림이 시작돼요. 체크리스트로 신고까지 해 보세요</p>}
    </>
  );
}
