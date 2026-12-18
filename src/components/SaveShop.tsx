"use client";
// 「내 가게 인증」 토글 (T-190·197) — 이 브라우저의 내 가게 목록(yj.v1.shop.{id})에 넣고 빼기. 맨 위 「내 가게」·알림함에 바로 반영.
// MVP 는 서버 저장·본인 확인 없음 — 운영 단계에서 영업신고증 등 서류로 사장님 본인 인증(토스트로 안내).
import { CHANGE_EVENT, patchShop, shopKey } from "@/lib/owner-store";
import { useShop } from "@/lib/use-owner-store";
import { SAMPLE_BY_ID } from "@/lib/samples";

export default function SaveShop({ shopId, name, className = "" }: { shopId: string; name: string; className?: string }) {
  const { rec } = useShop(shopId);
  const saved = !!rec;
  // 예시 가게를 내 가게로 하면 예시 상태(신고 완료/야장 해요)를 이어받는다 (T-230 — 인증만 했는데 지도 표시가 사라지지 않게)
  const add = () => { const s = SAMPLE_BY_ID.get(shopId); patchShop(shopId, s ? { name, yajang: "yes", filed: s.status === "filed" } : { name }); showToast(); };
  const remove = () => {
    if (!window.confirm(`「${name}」을(를) 내 가게에서 해제할까요?`)) return;
    try { localStorage.removeItem(shopKey(shopId)); } catch { /* 저장 막힘 */ }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };
  return (
    <>
      <button type="button" className={`save-shop head${saved ? " on" : ""} ${className}`} aria-pressed={saved} onClick={saved ? remove : add} data-testid="save-shop"
        aria-label={saved ? "내 가게로 등록됨 — 누르면 해제" : "내 가게 인증"}>
        {saved ? "✓ 내 가게" : "내 가게 인증"}
      </button>
    </>
  );
}

// 토스트는 body 에 직접 붙인다 — 인증 순간 안내 상자(GateCard)가 체크리스트 버튼으로 바뀌며 이 컴포넌트가 사라져도 항상 보이게 (Kenny 지시)
function showToast() {
  document.querySelector('[data-testid="save-toast"]')?.remove();
  const el = document.createElement("p");
  el.className = "save-toast";
  el.setAttribute("role", "status");
  el.dataset.testid = "save-toast";
  el.textContent = "내 가게로 했어요. 지금은 이 브라우저에만 저장돼요 — 운영 단계에서는 영업신고증 등 서류로 사장님 본인 인증을 받아요";
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}
