// 사장님 기록 — 브라우저(localStorage)에만 저장. 서버 저장·로그인·공유 없음 (T-159 §10, Kenny 확정)
// 키: yj.v1.shop.{shopId} = 가게 1곳 기록 / yj.v1.docs = 이 브라우저에서 발급한 문서확인번호 목록
// 저장이 막힌 브라우저(사생활 보호 모드 등)·처음 온 사람 = 빈 상태로 안전하게 동작한다 (모든 접근 try/catch).
// 받지 않는 것: 연락처·사업자등록번호·대표자 이름·메뉴 가격·매출.
//
// 쓰는 법(클라이언트 컴포넌트만):
//   import { useShop, useDocs } from "@/lib/use-owner-store";      // 읽기 + 바뀌면 다시 그림
//   import { answer, saveInfo, setAlarm, addDoc, clearAll } from "@/lib/owner-store"; // 쓰기

export const DAYS = ["월", "화", "수", "목", "금", "토", "일"] as const;
export type Day = (typeof DAYS)[number];

/** 야장 해요/안 해요 답 — /api/checkin 의 kind 와 같은 이름 */
export type AnswerKind = "yes_filed" | "yes_unfiled" | "no";

/** 가게 정보 (사장님이 고른 것) */
export type ShopInfo = {
  openDays: Day[];
  openTime: string | null; // "17:00"
  closeTime: string | null; // "23:00" · "01:00"
  outdoor: boolean | null; // 바깥 자리 있어요?
  outdoorArea: number | null; // ㎡
  tables: number | null;
  menuTypes: string[]; // 구이·찜…
  menus: string[]; // 대표 메뉴 ≤3
};

export type ShopRecord = {
  yajang: "yes" | "no" | null; // 야장 해요
  filed: boolean | null; // 신고(허가) 했어요 — yajang=yes 일 때만 의미
  info: ShopInfo | null; // 가게 정보 (아직 안 적었으면 null)
  alarmOn: boolean;
  converted: boolean; // 「아직」 → 「신고 했어요」로 바꾼 적 있음 (구청 전환 현황)
  name?: string; // 가게 이름 (내 가게 목록 — 서울 어느 가게든)
  alert?: string | null; // 알림 시각 "22:30" (조례 시간 제한 없으면 null)
  stop?: string | null; // 바깥 영업 금지 시각 "23:00"
  updatedAt: string; // ISO
};

export type DocEntry = {
  code: string; // YJ-XXXX-XXXX-XXXX
  shopId: string;
  name?: string; // 가게 이름 (목록 표시용)
  area?: number; // 신청 면적 ㎡
  issued: string; // YYYY-MM-DD
  createdAt: string; // ISO
};

export const PREFIX = "yj.v1.";
export const shopKey = (shopId: string) => `${PREFIX}shop.${shopId}`;
export const DOCS_KEY = `${PREFIX}docs`;
export const CHANGE_EVENT = "yj-store";
const DOCS_MAX = 50;

export const EMPTY_INFO: ShopInfo = { openDays: [], openTime: null, closeTime: null, outdoor: null, outdoorArea: null, tables: null, menuTypes: [], menus: [] };
export const EMPTY_SHOP: ShopRecord = { yajang: null, filed: null, info: null, alarmOn: false, converted: false, updatedAt: "" };

type KV = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

/** 브라우저 저장소. 서버·막힌 브라우저면 null */
function ls(st?: KV | null): KV | null {
  if (st !== undefined) return st;
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function notify() {
  try {
    if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch { /* 무시 */ }
}

function readJson(k: string, st?: KV | null): unknown {
  try {
    const raw = ls(st)?.getItem(k);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(k: string, v: unknown, st?: KV | null): boolean {
  const s = ls(st);
  if (!s) return false;
  try {
    s.setItem(k, JSON.stringify(v));
    notify();
    return true;
  } catch {
    return false;
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const strArr = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const numOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const strOrNull = (v: unknown) => (typeof v === "string" && v ? v : null);
const boolOrNull = (v: unknown) => (typeof v === "boolean" ? v : null);

/** 저장된 값이 깨져 있어도 화면이 깨지지 않게 모양을 맞춘다 */
function cleanInfo(v: unknown): ShopInfo | null {
  if (!isObj(v)) return null;
  return {
    openDays: strArr(v.openDays).filter((d): d is Day => (DAYS as readonly string[]).includes(d)),
    openTime: strOrNull(v.openTime),
    closeTime: strOrNull(v.closeTime),
    outdoor: boolOrNull(v.outdoor),
    outdoorArea: numOrNull(v.outdoorArea),
    tables: numOrNull(v.tables),
    menuTypes: strArr(v.menuTypes),
    menus: strArr(v.menus).map((m) => m.trim()).filter(Boolean).slice(0, 3),
  };
}

function cleanShop(v: unknown): ShopRecord | null {
  if (!isObj(v)) return null;
  return {
    yajang: v.yajang === "yes" || v.yajang === "no" ? v.yajang : null,
    filed: boolOrNull(v.filed),
    info: cleanInfo(v.info),
    alarmOn: v.alarmOn === true,
    converted: v.converted === true,
    name: typeof v.name === "string" ? v.name : undefined,
    alert: typeof v.alert === "string" ? v.alert : v.alert === null ? null : undefined,
    stop: typeof v.stop === "string" ? v.stop : v.stop === null ? null : undefined,
    updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : "",
  };
}

/** 가게 기록 읽기 — 없으면 null */
export function readShop(shopId: string, st?: KV | null): ShopRecord | null {
  return cleanShop(readJson(shopKey(shopId), st));
}

/** 가게 기록 일부 고치기 (수정 시각 자동). 저장 실패면 null */
export function patchShop(shopId: string, patch: Partial<Omit<ShopRecord, "updatedAt">>, st?: KV | null): ShopRecord | null {
  const cur = readShop(shopId, st) ?? EMPTY_SHOP;
  const next: ShopRecord = { ...cur, ...patch, updatedAt: new Date().toISOString() };
  if (patch.info !== undefined) next.info = cleanInfo(patch.info);
  return writeJson(shopKey(shopId), next, st) ? next : null;
}

/** 「야장 해요 · 신고 했어요/아직이요」 또는 「안 할래요」 */
export function answer(shopId: string, kind: AnswerKind, st?: KV | null): ShopRecord | null {
  if (kind === "no") return patchShop(shopId, { yajang: "no", filed: null }, st);
  const cur = readShop(shopId, st);
  const converted = !!cur?.converted || (kind === "yes_filed" && cur?.yajang === "yes" && cur.filed === false);
  return patchShop(shopId, { yajang: "yes", filed: kind === "yes_filed", converted }, st);
}

/** 이 기록이 어떤 답인지 (없으면 null) */
export function kindOf(r: ShopRecord | null): AnswerKind | null {
  if (!r || !r.yajang) return null;
  if (r.yajang === "no") return "no";
  return r.filed ? "yes_filed" : "yes_unfiled";
}

/** 가게 이름·알림 시각을 기록에 적어 둔다 (기록이 있을 때만, 바뀐 게 있을 때만) */
export function remember(shopId: string, meta: { name: string; alert: string | null; stop: string | null }, st?: KV | null) {
  const cur = readShop(shopId, st);
  if (!cur || (cur.name === meta.name && cur.alert === meta.alert && cur.stop === meta.stop)) return;
  writeJson(shopKey(shopId), { ...cur, ...meta }, st);
}

export const saveInfo = (shopId: string, info: ShopInfo, st?: KV | null) => patchShop(shopId, { info }, st);
export const setAlarm = (shopId: string, on: boolean, st?: KV | null) => patchShop(shopId, { alarmOn: on }, st);

/** 이 브라우저에 기록이 있는 가게 전부 (최근 수정 순) */
export function listShops(st?: KV | null): { shopId: string; rec: ShopRecord }[] {
  const s = ls(st);
  if (!s) return [];
  const out: { shopId: string; rec: ShopRecord }[] = [];
  try {
    const pre = `${PREFIX}shop.`;
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (!k?.startsWith(pre)) continue;
      const rec = readShop(k.slice(pre.length), s);
      if (rec) out.push({ shopId: k.slice(pre.length), rec });
    }
  } catch { /* 빈 목록 */ }
  return out.sort((a, b) => b.rec.updatedAt.localeCompare(a.rec.updatedAt));
}

/** 신고 전환 현황 (이 브라우저 기록) — 야장 해요 중 신고한/안 한 가게 수 */
export function conversionOf(shops: { rec: ShopRecord }[]) {
  const yes = shops.filter((x) => x.rec.yajang === "yes");
  return { yes: yes.length, filed: yes.filter((x) => x.rec.filed).length, unfiled: yes.filter((x) => !x.rec.filed).length, converted: yes.filter((x) => x.rec.filed && x.rec.converted).length };
}

/** 발급한 문서확인번호 목록 (최근 것 먼저) */
export function readDocs(st?: KV | null): DocEntry[] {
  const v = readJson(DOCS_KEY, st);
  if (!Array.isArray(v)) return [];
  return v.filter((d): d is DocEntry => isObj(d) && typeof d.code === "string" && typeof d.shopId === "string" && typeof d.issued === "string")
    .map((d) => ({ ...d, createdAt: typeof d.createdAt === "string" ? d.createdAt : "" }));
}

/** 번호 추가 — 같은 번호는 맨 앞으로 옮기고 하나만 둔다. 최대 50개 */
export function addDoc(d: Omit<DocEntry, "createdAt"> & { createdAt?: string }, st?: KV | null): boolean {
  const entry: DocEntry = { ...d, createdAt: d.createdAt ?? new Date().toISOString() };
  const list = [entry, ...readDocs(st).filter((x) => x.code !== d.code)].slice(0, DOCS_MAX);
  return writeJson(DOCS_KEY, list, st);
}

/** 「내 기록 지우기」 — yj.v1.* 전부 */
export function clearAll(st?: KV | null): boolean {
  const s = ls(st);
  if (!s) return false;
  try {
    const keys: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k?.startsWith(PREFIX)) keys.push(k);
    }
    keys.forEach((k) => s.removeItem(k));
    notify();
    return true;
  } catch {
    return false;
  }
}

// ── 알림함 (T-189) — yj.v1.inbox = 데일리 브리핑·정리 알림 카드. 가게별, 최근 것 먼저, 최대 100개 ──
export type InboxKind = "daily" | "close" | "live";
export type InboxItem = { id: string; shopId: string; name: string; kind: InboxKind; date: string; at: string; title: string; body: string; read: boolean };
export const INBOX_KEY = `${PREFIX}inbox`;
const INBOX_MAX = 100;

export function readInbox(st?: KV | null): InboxItem[] {
  const v = readJson(INBOX_KEY, st);
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is InboxItem => isObj(x) && typeof x.id === "string" && typeof x.shopId === "string" && (x.kind === "daily" || x.kind === "close" || x.kind === "live") && typeof x.date === "string")
    .map((x) => ({ ...x, name: String(x.name ?? ""), title: String(x.title ?? ""), body: String(x.body ?? ""), at: String(x.at ?? ""), read: x.read === true }));
}

/** 카드 추가 — 같은 id(가게·날짜·종류)는 한 번만. 새로 넣었으면 true */
export function addInbox(item: Omit<InboxItem, "id" | "at" | "read"> & { at?: string }, st?: KV | null): boolean {
  const id = `${item.kind}:${item.shopId}:${item.date}`;
  const list = readInbox(st);
  if (list.some((x) => x.id === id)) return false;
  const next: InboxItem = { ...item, id, at: item.at ?? new Date().toISOString(), read: false };
  return writeJson(INBOX_KEY, [next, ...list].slice(0, INBOX_MAX), st);
}

export function markRead(id?: string, st?: KV | null): boolean {
  const list = readInbox(st);
  if (!list.some((x) => !x.read && (!id || x.id === id))) return true;
  return writeJson(INBOX_KEY, list.map((x) => (!id || x.id === id ? { ...x, read: true } : x)), st);
}

/** 신청에서 도면·면적을 저장하거나 지도에서 구역을 보려 할 때 「야장 해요」를 켠다 (Kenny 지시 — 꺼져 있으면 지도에 아무것도 안 보이므로).
 *  이미 켜져 있으면(신고 완료 포함) 그대로. 진행 기록(yj.v1.apply)은 켜고 꺼도 남는다 */
export function ensureYajang(shopId: string, st?: KV | null): ShopRecord | null {
  const cur = readShop(shopId, st);
  if (cur?.yajang === "yes") return cur;
  return patchShop(shopId, { yajang: "yes", filed: false }, st);
}
