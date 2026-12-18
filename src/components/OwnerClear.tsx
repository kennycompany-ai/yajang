"use client";
// 「내 기록 지우기」 (T159 §10) — 이 브라우저에 남긴 yj.v1.* 만 지운다.
import { useState } from "react";
import { clearAll } from "@/lib/owner-store";

export default function OwnerClear() {
  const [done, setDone] = useState(false);
  return (
    <div className="owner-clear" data-testid="owner-clear">
      <p>기록은 이 휴대폰(브라우저)에만 남고 다른 사람과 나누지 않아요.</p>
      <button type="button" onClick={() => { if (window.confirm("이 브라우저에 남긴 야장 기록을 모두 지울까요?")) { clearAll(); setDone(true); } }}>
        내 기록 지우기
      </button>
      {done && <p role="status">✓ 지웠어요.</p>}
    </div>
  );
}
