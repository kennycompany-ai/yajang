"use client";
// apply-store 읽기 훅 — 서버·첫 그림은 빈 상태, 브라우저에서 저장값 (T-199)
import { useSyncExternalStore } from "react";
import { CHANGE_EVENT } from "./owner-store";
import { applyKey, EMPTY_APPLY, readApply, type ApplyRec } from "./apply-store";

function subscribe(cb: () => void) {
  window.addEventListener(CHANGE_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(CHANGE_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

const snaps = new Map<string, { raw: string | null | undefined; val: ApplyRec }>();
function snap(shopId: string): ApplyRec {
  let raw: string | null = null;
  try { raw = window.localStorage.getItem(applyKey(shopId)); } catch { /* 막힌 브라우저 */ }
  const c = snaps.get(shopId);
  if (c && c.raw === raw) return c.val;
  const val = readApply(shopId);
  snaps.set(shopId, { raw, val });
  return val;
}

export function useApply(shopId: string): ApplyRec {
  return useSyncExternalStore(subscribe, () => snap(shopId), () => EMPTY_APPLY);
}
