"use client";
// 전체 화면 모달 (T-188 B) — 지도에서 「② 야장 신청 체크리스트」 흐름을 페이지 이동 없이 띄운다.
// 닫기(× · Esc · 뒤로가기) = 지도(/)로. 지도는 뒤에 그대로 살아 있어 고른 가게·줌이 남는다.
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export default function ShopModal({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const close = () => router.push("/", { scroll: false });
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    box.current?.focus();
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="shop-modal" role="dialog" aria-modal="true" aria-label="야장 신청 체크리스트" data-testid="shop-modal">
      <div className="shop-modal-bar">
        <span>야장 길잡이</span>
        <button type="button" onClick={close} aria-label="닫고 지도로" data-testid="modal-close">× 닫기</button>
      </div>
      <div className="shop-modal-body" ref={box} tabIndex={-1}>{children}</div>
    </div>
  );
}
