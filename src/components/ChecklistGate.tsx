"use client";
// 야장 신청 체크리스트는 「내 가게 인증」한 가게에서만 연다 (T-218).
// 인증 여부는 owner-store 에서 읽기만 (쓰기는 SaveShop 의 기존 동작 그대로).
import { ActionBar } from "@/components/owner";
import SaveShop from "@/components/SaveShop";
import YajangToggle from "@/components/YajangToggle";
import { useShop } from "@/lib/use-owner-store";

export const GATE_TEXT = "내 가게 인증하면 체크리스트가 열려요";

/** 가게 패널·가게 화면 아래 버튼 자리 — 인증 ✓ 면 체크리스트 버튼, 아니면 안내 한 줄 + 인증 버튼 */
export default function ChecklistGate({ shopId, name, href, sticky = false }: { shopId: string; name: string; href: string; sticky?: boolean }) {
  const { rec, ready } = useShop(shopId);
  if (!ready) return null;
  // 내 가게면 「야장 해요」 + 체크리스트 (상태 3단계: 내 가게 → 야장 해요 → 신고 완료)
  if (rec) return (
    <div className="gate-on">
      <YajangToggle shopId={shopId} name={name} />
      <ActionBar sticky={sticky} primary={{ label: "② 야장 신청 체크리스트", href }} />
    </div>
  );
  return <GateCard shopId={shopId} name={name} />;
}

export function GateCard({ shopId, name }: { shopId: string; name: string }) {
  return (
    <div className="ck-gate" data-testid="checklist-gate">
      <p>{GATE_TEXT}</p>
      <SaveShop shopId={shopId} name={name} className="in-gate" />
    </div>
  );
}
