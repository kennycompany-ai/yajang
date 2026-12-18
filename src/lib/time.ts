/** 최근 기록 목록에 보여 줄 범위 — 최근 24시간 */
export function recentSince(): Date {
  return new Date(Date.now() - 24 * 3600 * 1000);
}

export function fmtTime(d: Date): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(d);
}
