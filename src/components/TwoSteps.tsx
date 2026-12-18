"use client";
// 사장님은 두 가지만 (T-180) — ① 상호명 검색 → ② 야장 신청 체크리스트(신청은 사장님이 직접). 나머지(시간·점검표·신청서·구청 확인)는 이어서 알아서.
// ② 를 누르면 내 가게(여러 곳이면 첫 번째)의 체크리스트로, 내 가게가 없으면 먼저 찾아 인증하라고 안내 (T-218).
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useShops } from "@/lib/use-owner-store";

export default function TwoSteps({ now, compact = false }: { now: 1 | 2 | 3; compact?: boolean }) {
  const st = (n: 1 | 2) => (now > n ? "done" : now === n ? "on" : "");
  const shops = useShops();
  const [hint, setHint] = useState(false);
  const router = useRouter();
  function openChecklist() {
    const first = shops[0];
    // 지도 위 모달로 연다(소프트 이동 → @modal 가로채기). 지도·고른 가게·줌 유지 (T-227)
    if (first) router.push(`/shop/${encodeURIComponent(first.shopId)}/apply?step=1`, { scroll: false });
    else setHint(true);
  }
  return (
    <div className={`two-steps${compact ? " compact" : ""}`} data-testid="two-steps">
      <ol>
        <li className={st(1)} aria-current={now === 1 ? "step" : undefined}><span className="n">{now > 1 ? "✓" : "1"}</span>상호명 검색</li>
        <li className={`${st(2)} ts-go`} aria-current={now === 2 ? "step" : undefined}>
          <button type="button" onClick={openChecklist} data-testid="two-steps-2"><span className="n">{now > 2 ? "✓" : "2"}</span>야장 신청 체크리스트</button>
        </li>
      </ol>
      {hint && <p className="ts-hint" role="status" data-testid="two-steps-hint">먼저 상호명으로 가게를 찾아 「내 가게 인증」을 눌러 주세요</p>}
      {!compact && !hint && <p>이 두 가지면 시간·점검표·신청서·구청 확인까지 이어져요</p>}
    </div>
  );
}
