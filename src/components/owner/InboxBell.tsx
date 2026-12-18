"use client";
// 알림함 종 + 안 읽은 수 (T-189) · 이 컴포넌트가 열려 있는 동안 가게마다 알림을 예약한다(앱이 열려 있거나 뒤에 있을 때만 — 서버 푸시는 다음 단계).
//   데일리 브리핑: 영업하는 날 하루 1번, 문 여는 시각 1시간 전(가게 정보 없으면 16:30). 지난 시각이면 조용히 알림함에만 넣는다.
//   정리 알림: 알림 켠 가게, 금지 시각 30분 전 → 알림함 + 휴대폰 알림.
import Link from "next/link";
import { useEffect } from "react";
import { addInbox, type ShopRecord } from "@/lib/owner-store";
import { kstDate } from "@/lib/doccode";
import { ALARM_TITLE, alarmBody, notify } from "@/lib/notify";
import { closesBefore, DAYS, korTime, nextAt } from "@/lib/profile";
import { useInbox, useShops } from "@/lib/use-owner-store";
import s from "./owner.module.css";

export function briefBody(rec: ShopRecord): string {
  const tail = "날씨·인파는 상세 보고서에서 볼 수 있어요";
  if (rec.stop && rec.alert) return `바깥 영업 금지 ${korTime(rec.stop)} · ${korTime(rec.alert)}에 정리 알림 · ${tail}`;
  if (rec.stop === null) return `조례상 바깥 영업 금지 시각 없음 · ${tail}`;
  return tail;
}

const briefAt = (rec: ShopRecord) => {
  const o = rec.info?.openTime;
  if (!o) return "16:30";
  const h = (Number(o.slice(0, 2)) + 23) % 24;
  return `${String(h).padStart(2, "0")}:${o.slice(3, 5)}`;
};

function openToday(rec: ShopRecord, now = new Date()) {
  const days = rec.info?.openDays ?? [];
  if (!days.length) return true; // 영업 요일 모름 = 매일
  const d = DAYS[(new Date(now.getTime() + 9 * 3600e3).getUTCDay() + 6) % 7];
  return days.includes(d);
}

export default function InboxBell() {
  const shops = useShops();
  const unread = useInbox().filter((x) => !x.read).length;
  const key = shops.map((x) => `${x.shopId}:${x.rec.updatedAt}:${x.rec.alert}`).join("|");

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const now = new Date();
    const today = kstDate(now);
    for (const { shopId, rec } of shops) {
      if (rec.yajang !== "yes" || !openToday(rec, now)) continue;
      const name = rec.name ?? "내 가게";
      const url = `/inbox`;
      // 데일리 브리핑
      const [bh, bm] = briefAt(rec).split(":").map(Number);
      const bAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), bh, bm);
      const daily = () => addInbox({ shopId, name, kind: "daily", date: today, title: "오늘의 가게 브리핑", body: briefBody(rec) });
      if (bAt <= now) daily();
      else timers.push(setTimeout(() => { if (daily()) void notify(`${ALARM_TITLE} · ${name}`, `오늘의 가게 브리핑 — ${briefBody(rec)}`, url); }, bAt.getTime() - now.getTime()));
      // 정리 알림
      if (rec.filed && rec.alarmOn && rec.alert && rec.stop && !closesBefore(rec.info?.closeTime ?? null, rec.alert)) {
        const at = nextAt(rec.alert, rec.info?.openDays.length ? rec.info.openDays : null, now);
        if (at && kstDate(at) === today) {
          const stop = rec.stop;
          timers.push(setTimeout(() => {
            addInbox({ shopId, name, kind: "close", date: today, title: `${korTime(rec.alert!)} 정리 알림`, body: alarmBody(korTime(stop)) });
            void notify(`${ALARM_TITLE} · ${name}`, alarmBody(korTime(stop)), `/shop/${encodeURIComponent(shopId)}/apply?step=5`);
          }, at.getTime() - now.getTime()));
        }
      }
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <Link href="/inbox" className={s.bell} data-testid="inbox-bell" aria-label={`알림함${unread ? ` — 안 읽은 알림 ${unread}개` : ""}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
      <span>알림함</span>
      {unread > 0 && <b className={s.bellN} data-testid="inbox-unread">{unread}</b>}
    </Link>
  );
}
