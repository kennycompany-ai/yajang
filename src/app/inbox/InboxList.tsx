"use client";
// 알림함 목록 (T-219 재디자인) — 날짜별. 「오늘의 가게 브리핑」은 큰 카드 한 장(날짜·가게 → 핵심 3줄 → 버튼 2개),
// 정리 알림 등 나머지는 한 줄 카드. 안 읽음 = 점, 읽은 한 줄 카드 = 흐리게. 열면 1.5초 뒤 모두 읽음.
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/owner";
import { markRead, type InboxItem, type ShopRecord } from "@/lib/owner-store";
import { useInbox, useShops } from "@/lib/use-owner-store";
import s from "./inbox.module.css";

const DOW = "일월화수목금토";
const label = (d: string) => { const t = new Date(`${d}T12:00:00+09:00`); return `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일(${DOW[t.getUTCDay()]})`; };
const hm = (t?: string | null) => (t ? `${Number(t.slice(0, 2))}:${t.slice(3, 5)}` : "");
const PTY: Record<number, string> = { 1: "비", 2: "비·눈", 3: "눈", 4: "소나기", 5: "빗방울", 6: "빗방울·눈날림", 7: "눈날림" };

type Wx = { wx: { t1h: number | null; pty: number; wsd: number | null } | null; night: { line: { t: number; pop: number | null }[] } | null };

function Cloud() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z" />
    </svg>
  );
}

/** 오늘 밤 날씨 한 줄 — 골목 레이더와 같은 값(/api/live). 못 받으면 줄을 감춘다 */
function useWeather(shopId: string | null) {
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    if (!shopId) return;
    let off = false;
    fetch(`/api/live/${encodeURIComponent(shopId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Wx | null) => {
        if (off || !j) return;
        const parts: string[] = [];
        if (j.wx?.t1h != null) parts.push(`지금 ${Math.round(j.wx.t1h)}℃`);
        if (j.wx && PTY[j.wx.pty]) parts.push(PTY[j.wx.pty]);
        const pops = (j.night?.line ?? []).map((x) => x.pop).filter((x): x is number => x != null);
        if (pops.length) { const m = Math.max(...pops); parts.push(m >= 40 ? `밤 비 올 확률 ${m}%` : "밤사이 비 소식 없음"); }
        if (j.wx?.wsd != null && j.wx.wsd >= 7) parts.push(`바람 ${j.wx.wsd}m/s`);
        if (parts.length) setLine(parts.join(" · "));
      })
      .catch(() => {});
    return () => { off = true; };
  }, [shopId]);
  return line;
}

function Brief({ x, rec, top }: { x: InboxItem; rec?: ShopRecord; top: boolean }) {
  const wx = useWeather(top ? x.shopId : null);
  const id = encodeURIComponent(x.shopId);
  return (
    <li className={s.brief} data-kind="daily" data-read={x.read ? "1" : "0"} data-testid="inbox-card">
      <div className={s.briefHead}>
        <span className={s.meta}>{label(x.date)} · 오늘의 가게 브리핑</span>
        {!x.read && <i className={s.dot} aria-label="안 읽음" />}
      </div>
      <p className={s.shopName}>{x.name || "내 가게"}</p>
      <ul className={s.lines}>
        {rec?.stop ? (
          <li className={s.stop}><Icon name="no" /><span>바깥 영업 끝 <b>{hm(rec.stop)}</b></span></li>
        ) : (
          <li className={s.free}><Icon name="ok" /><span>조례상 바깥 영업 끝 시각 없음</span></li>
        )}
        {rec?.alert && <li><Icon name="clock" /><span><b>{hm(rec.alert)}</b> 정리 알림</span></li>}
        {wx && <li><Cloud /><span>{wx}</span></li>}
      </ul>
      <div className={s.actions}>
        <Link className={s.btnMain} href={`/shop/${id}/daily?d=${x.date}`} data-testid="daily-link">오늘 밤 예측 리포트<small>유료</small></Link>
        <Link className={s.btnSub} href={`/shop/${id}/live`} data-testid="radar-link">골목 레이더</Link>
      </div>
    </li>
  );
}

function Row({ x, many }: { x: InboxItem; many: boolean }) {
  return (
    <li className={s.row} data-kind={x.kind} data-read={x.read ? "1" : "0"} data-testid="inbox-card">
      <Link href={`/shop/${encodeURIComponent(x.shopId)}/live`} className={s.rowLink}>
        {!x.read ? <i className={s.dot} aria-label="안 읽음" /> : <i className={s.dotOff} />}
        <Icon name={x.kind === "live" ? "table" : "clock"} />
        <span className={s.rowText}><b>{x.title}</b>{many && x.name ? <span className={s.meta}> · {x.name}</span> : null}</span>
        <span className={s.meta}>{hm(new Date(new Date(x.at).getTime() + 9 * 3600e3).toISOString().slice(11, 16))}</span>
      </Link>
    </li>
  );
}

export default function InboxList() {
  const items = useInbox();
  const shops = useShops();
  const unread = items.filter((x) => !x.read).map((x) => x.id).join(",");
  useEffect(() => { if (unread) { const t = setTimeout(() => markRead(), 1500); return () => clearTimeout(t); } }, [unread]);
  const dates = [...new Set(items.map((x) => x.date))];
  const many = new Set(items.map((x) => x.shopId)).size > 1;
  if (items.length === 0) {
    const on = shops.some((x) => x.rec.yajang === "yes");
    return (
      <p className={s.empty} data-testid="inbox-empty">
        <Icon name="clock" />
        <span>받은 알림 0건 · {on ? "영업하는 날 문 여는 1시간 전에 브리핑이 와요" : "가게에서 「야장 해요」를 고르면 알림이 시작돼요"}</span>
      </p>
    );
  }
  return (
    <>
      {dates.map((d, di) => {
        const day = items.filter((x) => x.date === d);
        return (
          <section key={d} className={s.day}>
            {day.every((x) => x.kind !== "daily") && <h2 className={s.date}>{label(d)}</h2>}
            <ul className={s.list}>
              {day.filter((x) => x.kind === "daily").map((x) => <Brief key={x.id} x={x} rec={shops.find((y) => y.shopId === x.shopId)?.rec} top={di === 0} />)}
              {day.filter((x) => x.kind !== "daily").map((x) => <Row key={x.id} x={x} many={many} />)}
            </ul>
          </section>
        );
      })}
    </>
  );
}
