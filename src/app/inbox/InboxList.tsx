"use client";
// 알림함 목록 — 날짜별 카드. 열면 모두 읽음. 여러 가게면 가게 이름을 카드마다 보인다.
import Link from "next/link";
import { useEffect } from "react";
import { ownerStyles as o, Icon } from "@/components/owner";
import { briefBody } from "@/components/owner/InboxBell";
import InboxBell from "@/components/owner/InboxBell";
import { markRead } from "@/lib/owner-store";
import { useInbox, useShops } from "@/lib/use-owner-store";
import s from "./inbox.module.css";

const DOW = "일월화수목금토";
const label = (d: string) => { const t = new Date(`${d}T12:00:00+09:00`); return `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일(${DOW[t.getUTCDay()]})`; };

export default function InboxList() {
  const items = useInbox();
  const shops = useShops();
  const unread = items.filter((x) => !x.read).map((x) => x.id).join(",");
  useEffect(() => { if (unread) { const t = setTimeout(() => markRead(), 1500); return () => clearTimeout(t); } }, [unread]);
  const dates = [...new Set(items.map((x) => x.date))];
  const many = new Set(items.map((x) => x.shopId)).size > 1;
  return (
    <>
      <p className={s.bellRow}><InboxBell /></p>
      {items.length === 0 ? (
        <div className={s.empty} data-testid="inbox-empty">
          <p>아직 알림이 없어요.</p>
          <p>{shops.some((x) => x.rec.yajang === "yes") ? "영업하는 날 브리핑 시각(문 여는 시각 1시간 전)이 되면 여기에 쌓여요." : "가게를 찾아 「야장 해요」를 고르면 알림이 시작돼요."}</p>
        </div>
      ) : dates.map((d) => (
        <section key={d} className={s.day}>
          <h2 className={s.date}>{label(d)}</h2>
          <ul className={s.list}>
            {items.filter((x) => x.date === d).map((x) => {
              const rec = shops.find((y) => y.shopId === x.shopId)?.rec;
              return (
                <li key={x.id} className={s.card} data-kind={x.kind} data-read={x.read ? "1" : "0"} data-testid="inbox-card">
                  <p className={s.kind}><Icon name={x.kind === "daily" ? "doc" : "clock"} />{x.title}{!x.read && <span className={s.new}>새 알림</span>}</p>
                  {(many || x.name) && <p className={s.shop}>{x.name}</p>}
                  <p className={s.body}>{x.kind === "daily" && rec ? briefBody(rec) : x.body}</p>
                  {x.kind === "daily" && (
                    <Link className={`${o.btn} ${o.primary}`} href={`/shop/${encodeURIComponent(x.shopId)}/daily?d=${x.date}`} data-testid="daily-link">
                      <Icon name="doc" />상세 보고서
                    </Link>
                  )}
                  {x.kind === "close" && <Link className={o.btn} href={`/shop/${encodeURIComponent(x.shopId)}/report`}>할 일 화면</Link>}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}
