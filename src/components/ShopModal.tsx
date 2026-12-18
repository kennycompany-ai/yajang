"use client";
// 체크리스트 모달 (T-188·196) — 지도 위에 뜨는 창. PC: 반투명 막 + 가운데 큰 창 / 휴대폰: 아래에서 올라오는 시트(위에 지도가 조금 비침).
// 닫기(× · 막 누르기 · Esc) = 모달을 열었던 화면으로(지도·/check·/gu 등). 지도·고른 가게·줌은 뒤에 그대로 남는다.
// 창(.sm-dialog)에 transform 을 걸어 안쪽 페이지의 position:fixed(아래 고정 버튼)가 창 바닥에 붙게 한다.
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { readModalBase } from "./ModalBase";

export default function ShopModal({ children, title = "야장 신청 체크리스트", back = false }: { children: React.ReactNode; title?: string; back?: boolean }) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  // 닫기 = 모달을 열었던 화면으로(지도·/check·/gu 등, ModalBase 가 기억). back = 바로 앞 기록으로
  const close = () => (back ? router.back() : router.push(readModalBase(), { scroll: false }));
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
    <div className="sm-root" data-testid="shop-modal">
      <div className="sm-back" onClick={close} aria-hidden="true" />
      <div className="sm-dialog" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sm-head">
          <span className="sm-grip" aria-hidden="true" />
          <b className="sm-title">{title}</b>
          <button type="button" onClick={close} aria-label="닫기" data-testid="modal-close">× 닫기</button>
        </div>
        <div className="sm-body" ref={box} tabIndex={-1}>{children}</div>
      </div>
    </div>
  );
}
