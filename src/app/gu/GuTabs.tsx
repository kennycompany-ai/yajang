"use client";
// 구청 대시보드 오른쪽 패널 — 탭(최근 서류 · 신고 전환 · 조례 규칙) · 신고 완료 숫자 · 출처 모달 (T-205)
import { useEffect, useState, type ReactNode } from "react";
import { conversionOf } from "@/lib/owner-store";
import { useShops } from "@/lib/use-owner-store";
import s from "./gu.module.css";

export function FiledCount({ sample }: { sample: number }) {
  const c = conversionOf(useShops());
  return <>{sample + c.filed}</>;
}

export function Tabs({ tabs }: { tabs: { k: string; label: string; body: ReactNode }[] }) {
  const [on, setOn] = useState(tabs[0].k);
  return (
    <div className={s.tabs}>
      <div className={s.tabBar} role="tablist">
        {tabs.map((t) => (
          <button key={t.k} type="button" role="tab" aria-selected={on === t.k} className={on === t.k ? s.tabOn : s.tab} onClick={() => setOn(t.k)} data-tab={t.k}>{t.label}</button>
        ))}
      </div>
      {tabs.map((t) => <div key={t.k} role="tabpanel" hidden={on !== t.k} className={s.tabBody}>{t.body}</div>)}
    </div>
  );
}

export function SourcesModal({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  // Esc 로 닫기 (키보드만 쓰는 담당자)
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  return (
    <>
      <button type="button" className={s.srcBtn} onClick={() => setOpen(true)} data-testid="src-open">출처 보기</button>
      {open && (
        <div className={s.modalBack} onClick={() => setOpen(false)}>
          <div className={s.modal} role="dialog" aria-modal="true" aria-label="데이터 출처" onClick={(e) => e.stopPropagation()}>
            <button type="button" className={s.modalX} onClick={() => setOpen(false)} autoFocus>× 닫기</button>
            {children}
          </div>
        </div>
      )}
    </>
  );
}
