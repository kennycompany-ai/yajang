// 문서확인번호 YJ-XXXX-XXXX-XXXX (5.4판 §4-5 · T-159 §8 A안 — 서버 저장 없음)
// 12글자 = 앞 11글자(55비트)에 가게 번호·바깥 면적·발급일을 담고, 마지막 1글자는 확인 글자.
// 글자: Crockford Base32 (0-9 A-Z 중 I L O U 제외). 읽을 때 대소문자·하이픈·공백 무시, O→0, I·L→1.
// 확인 글자: 앞 11글자 값에 홀수 가중치(1,3,…,21)를 곱한 합 mod 32 → 32글자 안에서 고른다(Crockford 표준 mod 37 기호 없음, §14 권고).
//   한 글자 오타는 모두 잡고(가중치가 홀수라 32와 서로소), 이웃 두 글자 뒤바뀜은 두 값 차이가 16일 때만 놓친다.
//
// 55비트 배치 (앞→뒤): 구 5 · 업종 1 · 인허가 연도 12 · 일련번호 17 · 바깥 면적 11(0.1㎡ 단위, 0~204.7) · 발급일 9(2026-01-01부터 날 수, 0~511)
// 가게 번호 = 인허가 관리번호 「3200000-101-2012-00235」 (구 기관코드 3000000~3240000 · 101 일반/104 휴게 · 연도 · 일련).

export const ALPHA = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const EPOCH = Date.UTC(2026, 0, 1);
const DAY = 86400000;
export const AREA_MAX = 204.7;

export type DocData = { shopId: string; area: number; issued: string /* YYYY-MM-DD (KST) */ };
export type Decoded = ({ ok: true } & DocData) | { ok: false; reason: string };

const FIELDS = [5, 1, 12, 17, 11, 9] as const;

function check(vals: number[]): number {
  let sum = 0;
  vals.forEach((v, i) => { sum += v * (2 * i + 1); });
  return sum % 32;
}

/** 발급일(KST) 문자열 */
export function kstDate(d: Date = new Date()): string {
  return new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

/** 사장님 서류용 번호 만들기. 담을 수 없는 값이면 null */
export function encodeDoc({ shopId, area, issued }: DocData): string | null {
  const m = shopId.match(/^3(\d{2})0000-(101|104)-(\d{4})-(\d{5})$/);
  if (!m) return null;
  const gu = Number(m[1]);
  const year = Number(m[3]);
  const serial = Number(m[4]);
  const a = Math.round((Number.isFinite(area) ? area : 0) * 10);
  const day = Math.round((Date.parse(`${issued}T00:00:00Z`) - EPOCH) / DAY);
  if (gu > 31 || year > 4095 || serial > 131071 || a < 0 || a > 2047 || !(day >= 0 && day <= 511)) return null;
  const parts = [gu, m[2] === "104" ? 1 : 0, year, serial, a, day];
  let n = BigInt(0);
  parts.forEach((v, i) => { n = (n << BigInt(FIELDS[i])) | BigInt(v); });
  const vals: number[] = [];
  for (let i = 10; i >= 0; i--) vals.push(Number((n >> BigInt(i * 5)) & BigInt(31)));
  vals.push(check(vals));
  const s = vals.map((v) => ALPHA[v]).join("");
  return `YJ-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

/** 입력 정리 — 대소문자·하이픈·공백 무시, O→0, I·L→1, 앞의 YJ 는 떼어 냄 */
export function normalize(input: string): string {
  let t = input.toUpperCase().replace(/[\s\-_.]/g, "");
  if (t.startsWith("YJ")) t = t.slice(2);
  return t.replace(/O/g, "0").replace(/[IL]/g, "1");
}

/** 보기 좋은 꼴로 */
export function pretty(core: string): string {
  return `YJ-${core.slice(0, 4)}-${core.slice(4, 8)}-${core.slice(8, 12)}`;
}

/** 번호 풀기 — 형식·글자·확인 글자·담긴 값 순으로 검사해 이유를 돌려준다 */
export function decodeDoc(input: string): Decoded {
  const t = normalize(input);
  if (t.length === 0) return { ok: false, reason: "번호를 넣어 주세요." };
  const badCh = [...t].filter((c) => !ALPHA.includes(c));
  if (badCh.length) return { ok: false, reason: `번호에 쓰지 않는 글자가 있어요: ${[...new Set(badCh)].join(" ")} (U 등은 쓰지 않습니다)` };
  if (t.length !== 12) return { ok: false, reason: `글자 수가 맞지 않아요 — YJ 뒤 12글자여야 하는데 ${t.length}글자입니다.` };
  const vals = [...t].map((c) => ALPHA.indexOf(c));
  if (check(vals.slice(0, 11)) !== vals[11]) return { ok: false, reason: "확인 글자가 맞지 않아요 — 한 글자가 잘못 입력됐거나 두 글자 순서가 바뀐 것 같습니다. 서류의 번호를 다시 확인해 주세요." };
  let n = BigInt(0);
  for (const v of vals.slice(0, 11)) n = (n << BigInt(5)) | BigInt(v);
  const out: number[] = [];
  let shift = 55;
  for (const w of FIELDS) { shift -= w; out.push(Number((n >> BigInt(shift)) & ((BigInt(1) << BigInt(w)) - BigInt(1)))); }
  const [gu, kind, year, serial, a, day] = out;
  if (gu > 24) return { ok: false, reason: "서울 자치구 번호가 아니에요 — 우리가 발급한 번호인지 확인해 주세요." };
  const shopId = `3${String(gu).padStart(2, "0")}0000-${kind ? "104" : "101"}-${String(year).padStart(4, "0")}-${String(serial).padStart(5, "0")}`;
  const issued = new Date(EPOCH + day * DAY).toISOString().slice(0, 10);
  return { ok: true, shopId, area: a / 10, issued };
}
