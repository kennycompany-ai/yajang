"use client";
// 「☆ 내 가게로 담기」 토글 (T-190) — 이 브라우저의 내 가게 목록(yj.v1.shop.{id})에 넣고 빼기. 맨 위 「내 가게」·알림함에 바로 반영.
import { useState } from "react";
import Link from "next/link";
import { CHANGE_EVENT, patchShop, shopKey } from "@/lib/owner-store";
import { useShop } from "@/lib/use-owner-store";

export default function SaveShop({ shopId, name, compact = false }: { shopId: string; name: string; compact?: boolean }) {
  const { rec } = useShop(shopId);
  const saved = !!rec;
  const [toast, setToast] = useState(false);
  const add = () => { patchShop(shopId, { name }); setToast(true); setTimeout(() => setToast(false), 3000); };
  const remove = () => {
    if (!window.confirm(`「${name}」을(를) 내 가게에서 뺄까요?`)) return;
    try { localStorage.removeItem(shopKey(shopId)); } catch { /* 저장 막힘 */ }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };
  return (
    <>
      <button type="button" className={`save-shop${saved ? " on" : ""}${compact ? " compact" : ""}`} aria-pressed={saved} onClick={saved ? remove : add} data-testid="save-shop"
        aria-label={saved ? "내 가게에 담았어요 — 누르면 빼기" : "내 가게로 담기"}>
        {compact ? (saved ? "★ 담음" : "☆ 담기") : (saved ? "★ 내 가게에 담았어요" : "☆ 내 가게로 담기")}
      </button>
      {toast && <p className="save-toast" role="status" data-testid="save-toast">내 가게에 담았어요 · <Link href="/mine">내 가게 보기</Link></p>}
    </>
  );
}
