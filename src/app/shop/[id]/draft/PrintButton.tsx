"use client";
// 인쇄 — 브라우저 인쇄 창만 연다 (저장·전송 없음)
export default function PrintButton({ className }: { className?: string }) {
  return <button type="button" className={className} onClick={() => window.print()}>인쇄 · PDF로 저장</button>;
}
