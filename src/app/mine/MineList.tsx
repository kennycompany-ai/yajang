"use client";
// 내 가게 목록 — owner-store 의 yj.v1.shop.* 전부. 알림 켠 가게는 이 화면이 열려 있는 동안 가게마다 영업일 기준으로 예약.
import { useEffect } from "react";
import { ActionBar, Icon, ownerStyles as o } from "@/components/owner";
import { kindOf, type ShopRecord } from "@/lib/owner-store";
import { ALARM_TITLE, alarmBody, scheduleAt } from "@/lib/notify";
import { closesBefore, korTime, nextAlarm, nextAt } from "@/lib/profile";
import { useShops } from "@/lib/use-owner-store";
import s from "./mine.module.css";

/** [가게 이름, 알림 시각?, 금지 시각?] */
export type Brief = [string, string?, string?];

const STATE = {
  yes_filed: { level: "ok", text: "바깥 신고 했어요" },
  yes_unfiled: { level: "ask", text: "아직 신고 안 했어요" },
  no: { level: "ask", text: "야장 안 해요" },
} as const;

function alarmLine(rec: ShopRecord, b: Brief): string {
  const [, alert] = b;
  if (!alert) return "조례 시간 제한 없음 — 알림 없음";
  if (!rec.alarmOn) return `알림 꺼짐 · ${korTime(alert)} 알림을 켤 수 있어요`;
  const info = rec.info;
  if (info && closesBefore(info.closeTime, alert)) return "문 닫는 시각이 더 일러서 알림이 울리지 않아요";
  const n = info ? nextAlarm(info, alert) : null;
  if (!n) return `영업하는 날 ${korTime(alert)}에 알려 드려요`;
  return `다음 알림: ${n.today ? "오늘" : `${n.day}요일`} ${korTime(alert)}`;
}

export default function MineList({ briefs }: { briefs: Record<string, Brief> }) {
  const all = useShops().filter((x) => briefs[x.shopId]);

  // 가게마다 다음 알림 예약 (화면이 열려 있거나 뒤에 있을 때)
  const key = all.map((x) => `${x.shopId}:${x.rec.updatedAt}`).join("|");
  useEffect(() => {
    const cancels = all.flatMap(({ shopId, rec }) => {
      const [, alert, stop] = briefs[shopId];
      if (!alert || !stop || !rec.alarmOn || rec.yajang !== "yes" || !rec.filed || closesBefore(rec.info?.closeTime ?? null, alert)) return [];
      const at = nextAt(alert, rec.info?.openDays.length ? rec.info.openDays : null);
      const name = briefs[shopId][0];
      return at ? [scheduleAt(at, `${ALARM_TITLE} · ${name}`, alarmBody(korTime(stop)), `/shop/${encodeURIComponent(shopId)}/report`)] : [];
    });
    return () => cancels.forEach((c) => c());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <>
      {all.length === 0 ? (
        <p className={s.empty} data-testid="mine-empty">아직 등록한 가게가 없어요. 아래 「가게 추가」를 눌러 가게를 찾아 주세요.</p>
      ) : (
        <ul className={s.list} data-testid="mine-list">
          {all.map(({ shopId, rec }) => {
            const b = briefs[shopId];
            const k = kindOf(rec);
            const base = `/shop/${encodeURIComponent(shopId)}`;
            return (
              <li key={shopId} className={s.card} data-shop={shopId}>
                <h2 className={s.name}>{b[0]}</h2>
                <p className={s.state} data-level={k ? STATE[k].level : "ask"} data-testid="mine-state">
                  <Icon name={k ? STATE[k].level : "ask"} />{k ? STATE[k].text : "야장 할지 아직 안 골랐어요"}
                </p>
                {k && k !== "no" && (
                  <p className={s.alarm} data-testid="mine-alarm"><Icon name="clock" />{k === "yes_filed" ? alarmLine(rec, b) : "신고를 마치면 알림을 켤 수 있어요"}</p>
                )}
                <a className={o.btn} href={k ? `${base}/report` : base}>이어 하기</a>
              </li>
            );
          })}
        </ul>
      )}
      <ActionBar primary={{ label: "가게 추가", href: "/", icon: "house" }} />
    </>
  );
}
