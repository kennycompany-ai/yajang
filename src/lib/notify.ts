// 알림 (T159 §12) — 권한 요청 + 서비스워커 showNotification. 거절·미지원이면 화면 안 알림으로 대체.
// 클라이언트에서만 쓴다. app 의 보고서 「알림 받기」·「지금 보내 보기」가 import 한다.
// 앱이 완전히 닫혀 있을 때 울리는 서버 푸시는 다음 단계(서버에 구독 저장 필요 — MVP 는 서버 저장 없음).

export type Perm = "granted" | "denied" | "default" | "unsupported";
export type Sent = "os" | "inpage";
export const INPAGE_EVENT = "yj-notify";
export type InPage = { title: string; body: string; url?: string };

export const ALARM_TITLE = "야장 길잡이";
/** 「30분 뒤(밤 11시)부터 가게 밖 영업이 안 돼요…」 — endLabel 예: "밤 11시" */
export const alarmBody = (endLabel: string) => `30분 뒤(${endLabel})부터 가게 밖 영업이 안 돼요. 손님께 알리고 정리를 시작하세요`;

export function supported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function permission(): Perm {
  if (!supported()) return "unsupported";
  return Notification.permission as Perm;
}

/** 서비스워커 등록(이미 있으면 그대로) — 실패해도 예외 없음 */
export async function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    return (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
  } catch { return null; }
}

/** 권한 묻기 — 버튼을 누른 순간에 부른다(브라우저 규칙) */
export async function askPermission(): Promise<Perm> {
  if (!supported()) return "unsupported";
  if (Notification.permission !== "default") return Notification.permission as Perm;
  try { return (await Notification.requestPermission()) as Perm; } catch { return "denied"; }
}

/** 알림 보내기 — 허용이면 진짜 OS 알림, 아니면 화면 안 알림. 돌려주는 값으로 어느 쪽인지 안다 */
export async function notify(title: string, body: string, url = "/"): Promise<Sent> {
  if (permission() === "granted") {
    try {
      const reg = (await registerSW()) ?? null;
      const ready = reg ? await Promise.race([navigator.serviceWorker.ready, new Promise<null>((r) => setTimeout(() => r(null), 3000))]) : null;
      const r = ready ?? reg;
      if (r) { await r.showNotification(title, { body, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", tag: "yj-alarm", data: { url } }); return "os"; }
      new Notification(title, { body, icon: "/icons/icon-192.png" });
      return "os";
    } catch { /* 아래 화면 안 알림으로 */ }
  }
  inPage({ title, body, url });
  return "inpage";
}

/** 화면 안 알림 — layout 의 PwaClient 가 띄운다 */
export function inPage(n: InPage) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<InPage>(INPAGE_EVENT, { detail: n }));
}

/** 정한 시각에 알림 예약(앱이 열려 있거나 백그라운드일 때만 울림). 돌려준 함수로 취소 */
export function scheduleAt(when: Date, title: string, body: string, url = "/"): () => void {
  const ms = when.getTime() - Date.now();
  if (ms <= 0 || ms > 24 * 3600 * 1000) return () => {};
  const t = setTimeout(() => { void notify(title, body, url); }, ms);
  return () => clearTimeout(t);
}
