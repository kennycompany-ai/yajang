"use client";
// 모달 닫기의 돌아갈 곳 — 모달이 떠 있지 않은 화면에 머물 때마다 그 주소를 기억해 둔다.
// ShopModal 은 닫을 때 이 주소로 간다(지도에서 열었으면 지도, /check 에서 열었으면 /check). 브라우저 탭 안에서만 쓴다.
import { useEffect } from "react";
import { usePathname } from "next/navigation";

export const BASE_KEY = "yj.modalBase";

export function readModalBase(): string {
  try {
    const v = window.sessionStorage.getItem(BASE_KEY);
    return v && v.startsWith("/") ? v : "/";
  } catch {
    return "/";
  }
}

export default function ModalBase() {
  const pathname = usePathname();
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (document.querySelector('[data-testid="shop-modal"]')) return; // 모달 안 이동은 기억하지 않는다
      try { window.sessionStorage.setItem(BASE_KEY, window.location.pathname + window.location.search); } catch { /* 저장 불가 = 지도로 */ }
    }, 0);
    return () => window.clearTimeout(t);
  }, [pathname]);
  return null;
}
