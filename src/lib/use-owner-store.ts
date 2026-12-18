"use client";
// owner-store 읽기 훅 — 서버 그림(SSR)에서는 빈 상태, 브라우저에서 저장값으로 다시 그린다. 다른 탭·같은 탭 저장 모두 반영.
import { useSyncExternalStore } from "react";
import { CHANGE_EVENT, DOCS_KEY, INBOX_KEY, PREFIX, listShops, readDocs, readInbox, readShop, shopKey, type DocEntry, type InboxItem, type ShopRecord } from "./owner-store";

function subscribe(cb: () => void) {
  window.addEventListener(CHANGE_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(CHANGE_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

const raw = (k: string) => {
  try {
    return window.localStorage.getItem(k);
  } catch {
    return null;
  }
};

/** 원문 문자열이 같으면 같은 객체를 돌려준다 (useSyncExternalStore 무한 갱신 방지) */
function memo<T>(read: () => T, key: () => string | null) {
  let lastKey: string | null | undefined;
  let last: T;
  return () => {
    const k = key();
    if (k !== lastKey) {
      lastKey = k;
      last = read();
    }
    return last;
  };
}

const shopSnaps = new Map<string, () => ShopRecord | null>();
/** 가게 1곳 기록. 서버·첫 그림 = null, 브라우저에서 저장값 */
export function useShop(shopId: string): { rec: ShopRecord | null; ready: boolean } {
  let snap = shopSnaps.get(shopId);
  if (!snap) {
    snap = memo(() => readShop(shopId), () => raw(shopKey(shopId)));
    shopSnaps.set(shopId, snap);
  }
  const rec = useSyncExternalStore(subscribe, snap, () => null);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  return { rec, ready };
}

const docsSnap = memo(() => readDocs(), () => raw(DOCS_KEY));
const EMPTY_DOCS: DocEntry[] = [];
export function useDocs(): DocEntry[] {
  return useSyncExternalStore(subscribe, docsSnap, () => EMPTY_DOCS);
}

const allKey = () => {
  try {
    const s = window.localStorage;
    const parts: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k?.startsWith(`${PREFIX}shop.`)) parts.push(k + "=" + s.getItem(k));
    }
    return parts.sort().join("\n");
  } catch {
    return "";
  }
};
const shopsSnap = memo(() => listShops(), allKey);
const EMPTY_SHOPS: { shopId: string; rec: ShopRecord }[] = [];
export function useShops() {
  return useSyncExternalStore(subscribe, shopsSnap, () => EMPTY_SHOPS);
}

const inboxSnap = memo(() => readInbox(), () => raw(INBOX_KEY));
const EMPTY_INBOX: InboxItem[] = [];
/** 알림함 카드 (최근 것 먼저) */
export function useInbox(): InboxItem[] {
  return useSyncExternalStore(subscribe, inboxSnap, () => EMPTY_INBOX);
}
