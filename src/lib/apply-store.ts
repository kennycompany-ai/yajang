// 야장 신청 5단계 진행 상태 (T-199) — 이 브라우저에만 저장. 키 `yj.v1.apply.{shopId}`.
// done: plan(② 도면) · road(③ 도로·땅 허가) · report(④ 면적 변경신고) — 「했어요」 체크.
// area: ② 도면에서 정한 바깥 면적(㎡) → ④ 신청서로 넘긴다.
// files: 단계마다 만든 결과물(도면 PDF·신청서·문서확인번호) — 「내 서류」 칸에 쌓인다.
// own: 사장님이 직접 준비할 서류(사진·사용계약서 등) 「준비했어요」 체크.
// 「이미 신고했어요」는 가게 기록(owner-store filed) 그대로 쓴다 — 켜면 ②~④ ✓.
import { CHANGE_EVENT, PREFIX } from "./owner-store";

export type StepKey = "plan" | "road" | "report";
export type ApplyFile = { k: string; label: string; href: string; at: string };
export type ApplyRec = { done: Partial<Record<StepKey, boolean>>; area: number | null; files: ApplyFile[]; own: Record<string, boolean> };

export const applyKey = (shopId: string) => `${PREFIX}apply.${shopId}`;
export const EMPTY_APPLY: ApplyRec = { done: {}, area: null, files: [], own: {} };

function store(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readApply(shopId: string): ApplyRec {
  try {
    const raw = store()?.getItem(applyKey(shopId));
    const v = raw ? JSON.parse(raw) : null;
    if (!v || typeof v !== "object") return EMPTY_APPLY;
    const done: ApplyRec["done"] = {};
    for (const k of ["plan", "road", "report"] as StepKey[]) if (v.done?.[k] === true) done[k] = true;
    const area = typeof v.area === "number" && Number.isFinite(v.area) ? v.area : null;
    const files = Array.isArray(v.files)
      ? v.files.filter((f: ApplyFile) => f && typeof f.k === "string" && typeof f.label === "string" && typeof f.href === "string")
      : [];
    const own: Record<string, boolean> = {};
    if (v.own && typeof v.own === "object") for (const [k, b] of Object.entries(v.own)) if (b === true) own[k] = true;
    return { done, area, files, own };
  } catch {
    return EMPTY_APPLY;
  }
}

function write(shopId: string, rec: ApplyRec): boolean {
  const s = store();
  if (!s) return false;
  try {
    s.setItem(applyKey(shopId), JSON.stringify(rec));
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return true;
  } catch {
    return false;
  }
}

/** 「했어요」 체크 켜기·끄기 */
export function setStepDone(shopId: string, k: StepKey, on: boolean): boolean {
  const cur = readApply(shopId);
  return write(shopId, { ...cur, done: { ...cur.done, [k]: on } });
}

/** ② 도면에서 정한 바깥 면적 */
export function setApplyArea(shopId: string, area: number | null): boolean {
  return write(shopId, { ...readApply(shopId), area });
}

/** 「내 서류」에 결과물 추가 — 같은 k 는 새것으로 바꾼다 */
export function addApplyFile(shopId: string, f: Omit<ApplyFile, "at"> & { at?: string }): boolean {
  const cur = readApply(shopId);
  const file: ApplyFile = { ...f, at: f.at ?? new Date().toISOString() };
  return write(shopId, { ...cur, files: [...cur.files.filter((x) => x.k !== f.k), file] });
}

/** 사장님이 직접 준비할 서류 「준비했어요」 */
export function setOwnReady(shopId: string, k: string, on: boolean): boolean {
  const cur = readApply(shopId);
  return write(shopId, { ...cur, own: { ...cur.own, [k]: on } });
}
