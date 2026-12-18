"use client";
// 인쇄 버튼 — 브라우저 인쇄 창(「PDF로 저장」 선택)을 연다. window.print 는 클라이언트에서만 가능해 예외로 클라이언트 컴포넌트.
export default function PrintButton({ label = "인쇄 · PDF로 저장" }: { label?: string }) {
  return <button type="button" className="btn go noprint" onClick={() => window.print()}>{label}</button>;
}
