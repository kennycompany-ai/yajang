// 사장님 가게 정보 — 고르는 칸·표기·다음 알림 계산. 저장은 owner-store(브라우저) (T-169 · §10)
// 받지 않는 것: 연락처·사업자등록번호·대표자 이름·메뉴 가격·매출.
import { DAYS, type Day, type ShopInfo } from "./owner-store";
export { DAYS, type Day, type ShopInfo };
export const MENU_TYPES = ["구이", "찜", "탕·찌개", "튀김", "회", "안주", "주류", "식사", "기타"] as const;
export const CLOSE_OPTS = ["22:00", "23:00", "24:00", "01:00", "02:00", "03:00"] as const;
export const OPEN_OPTS = ["11:00", "15:00", "17:00", "18:00"] as const;
export const TABLE_OPTS = [{ v: 2, label: "1~2개" }, { v: 4, label: "3~4개" }, { v: 8, label: "5~8개" }, { v: 9, label: "9개 이상" }] as const;

export const hasGrill = (p: ShopInfo | null) => !!p?.menuTypes.includes("구이");

/** 「밤 몇 시」 표기 */
export function hourText(hm: string): string {
  const h = Number(hm.slice(0, 2));
  if (h === 0 || h === 24) return "밤 12시";
  if (h < 6) return `새벽 ${h}시`;
  if (h < 12) return `오전 ${h}시`;
  if (h === 12) return "낮 12시";
  return `${h >= 18 ? "밤" : "오후"} ${h - 12}시`;
}

/** 닫는 시각이 알림 시각보다 이른가 (자정 넘김 고려: 06시 전은 다음 날로 본다) */
const mins = (hm: string) => { const [h, m] = hm.split(":").map(Number); const t = (h % 24) * 60 + m; return t < 6 * 60 ? t + 1440 : t; };
export const closesBefore = (close: string | null, alert: string) => !!close && mins(close) <= mins(alert);

/** 다음 알림 — 영업 요일·알림 시각(KST) 기준. 실제 발송 없음 */
export function nextAlarm(p: ShopInfo, alert: string, now = new Date()): { day: Day; today: boolean; off: Day[] } | null {
  if (!p.openDays.length) return null;
  const kst = new Date(now.getTime() + 9 * 3600 * 1000);
  const dow = (kst.getUTCDay() + 6) % 7; // 월=0
  const nowMin = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  const [ah, am] = alert.split(":").map(Number);
  for (let i = 0; i < 8; i++) {
    const d = DAYS[(dow + i) % 7];
    if (i === 0 && nowMin >= ah * 60 + am) continue;
    if (p.openDays.includes(d)) return { day: d, today: i === 0, off: DAYS.filter((x) => !p.openDays.includes(x)) };
  }
  return null;
}

/** 「밤 10시 30분」 표기 (알림·금지 시각) */
export function korTime(hm: string): string {
  const [h, m] = hm.split(":").map(Number);
  const part = h >= 18 || h < 4 ? "밤" : h < 12 ? "아침" : "낮";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${part} ${h12}시${m ? ` ${m}분` : ""}`;
}

/** 다음 알림 시각(24시간 안, 영업 요일만) — 휴대폰 시계가 한국 시간이라고 본다 */
export function nextAt(alert: string, days: string[] | null, now = new Date()): Date | null {
  const [h, m] = alert.split(":").map(Number);
  for (let i = 0; i < 2; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m);
    const day = "일월화수목금토"[d.getDay()];
    if (d > now && (!days?.length || days.includes(day))) return d;
  }
  return null;
}
