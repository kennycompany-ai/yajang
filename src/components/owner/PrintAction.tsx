"use client";
// 인쇄 / PDF 저장 — window.print 는 클라이언트에서만.
export default function PrintAction({ cls, children }: { cls: string; children: React.ReactNode }) {
  return <button type="button" className={cls} onClick={() => window.print()}>{children}</button>;
}
