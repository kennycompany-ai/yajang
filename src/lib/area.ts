// 바깥 자리 면적 — 확인서 ②줄의 참고 계산 (REQ-D06·D07). 순수 함수만: 서버로 보내거나 저장하지 않는다.

export const AREA_HINT = "0보다 크고 999 이하인 숫자(㎡)를 넣어 주세요";

/** 0 초과 999 이하, 소수 1자리까지의 숫자면 그 값, 아니면 null */
export function parseArea(raw: string): number | null {
  const t = raw.trim();
  if (!/^\d+(\.\d)?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= 999 ? n : null;
}

/** 부동소수 찌꺼기 없이 소수 2자리까지 */
const fmt = (n: number) => String(Math.round(n * 100) / 100);

/** 확인서에 보일 한 줄. ok=false 면 합계 없이 안내 문구 */
export function areaLine(raw: string, fa: string | number | null | undefined): { ok: boolean; text: string } {
  const y = parseArea(raw);
  if (y === null) return { ok: false, text: AREA_HINT };
  const x = Number(fa);
  if (fa === null || fa === undefined || fa === "" || !(x > 0)) return { ok: true, text: `바깥 자리 ${fmt(y)}㎡ (등록 면적 정보 없음)` };
  return { ok: true, text: `인허가 등록 면적 ${fmt(x)}㎡ + 바깥 자리 ${fmt(y)}㎡ = 합계 ${fmt(x + y)}㎡ (참고)` };
}
