"use client";
// 알림함 목록 (T-219 재디자인) — 날짜별. 「오늘의 가게 브리핑」은 큰 카드 한 장(날짜·가게 → 핵심 3줄 → 버튼 2개),
// 정리 알림 등 나머지는 한 줄 카드. 안 읽음 = 점, 읽은 한 줄 카드 = 흐리게. 열면 1.5초 뒤 모두 읽음(점은 이번에 보는 동안 유지).
// 정리(Kenny 지시): 큰 카드는 가장 최근 브리핑 1장만, 지난 브리핑은 한 줄. 카드마다 내용 한 줄. 누르면 종류별 화면(정리 알림 → ⑤ 지킬 것).
// 가게 기록이 없거나 야장 해요가 꺼진 가게는 지금 기록으로 시각을 지어내지 않고 받은 내용만 보인다.
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/owner";
import { markRead, type InboxItem, type ShopRecord } from "@/lib/owner-store";
import { useInbox, useShops } from "@/lib/use-owner-store";
import { kstDate } from "@/lib/doccode";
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

function Brief({ x, rec, fresh, today }: { x: InboxItem; rec?: ShopRecord; fresh: boolean; today: boolean }) {
  const wx = useWeather(today ? x.shopId : null);
  const id = encodeURIComponent(x.shopId);
  const live = rec?.yajang === "yes"; // 꺼진 가게는 지금 기록으로 끝 시각을 보여 주지 않는다
  return (
    <li className={s.brief} data-kind="daily" data-read={fresh ? "0" : "1"} data-testid="inbox-card">
      <div className={s.briefHead}>
        <span className={s.meta}>{label(x.date)} · 가게 브리핑</span>
        {fresh && <i className={s.dot} aria-label="새 알림" />}
      </div>
      <p className={s.shopName}>{x.name || "내 가게"}</p>
      <ul className={s.lines}>
        {!live ? (
          <li><Icon name="clock" /><span>{x.body}</span></li>
        ) : rec?.stop ? (
          <li className={s.stop}><Icon name="no" /><span>바깥 영업 끝 <b>{hm(rec.stop)}</b></span></li>
        ) : (
          <li className={s.free}><Icon name="ok" /><span>조례상 바깥 영업 끝 시각 없음</span></li>
        )}
        {live && rec?.alert && <li><Icon name="clock" /><span><b>{hm(rec.alert)}</b> 정리 알림{rec.alarmOn ? "" : " (꺼짐)"}</span></li>}
        {wx && <li><Cloud /><span>{wx}</span></li>}
      </ul>
      <div className={s.actions}>
        <Link className={s.btnMain} href={`/shop/${id}/daily?d=${x.date}`} data-testid="daily-link">{today ? "오늘 밤 예측 리포트" : "그날 리포트"}<small>유료</small></Link>
        <Link className={s.btnSub} href={`/shop/${id}/live`} data-testid="radar-link">골목 레이더</Link>
      </div>
    </li>
  );
}

const hrefOf = (x: InboxItem) => {
  const id = encodeURIComponent(x.shopId);
  return x.kind === "close" ? `/shop/${id}/apply?step=5` : x.kind === "daily" ? `/shop/${id}/daily?d=${x.date}` : `/shop/${id}/live`;
};
const ICON = { daily: "clock", live: "table", close: "no" } as const;

function Row({ x, many, fresh }: { x: InboxItem; many: boolean; fresh: boolean }) {
  const title = x.kind === "daily" ? "가게 브리핑" : x.title;
  return (
    <li className={s.row} data-kind={x.kind} data-read={fresh ? "0" : "1"} data-testid="inbox-card">
      <Link href={hrefOf(x)} className={s.rowLink}>
        {fresh ? <i className={s.dot} aria-label="새 알림" /> : <i className={s.dotOff} />}
        <Icon name={ICON[x.kind]} />
        <span className={s.rowText}>
          <b>{title}</b>{many && x.name ? <span className={s.meta}> · {x.name}</span> : null}
          {x.kind !== "daily" && x.body ? <span className={s.rowBody}>{x.body}</span> : null}
        </span>
        <span className={s.meta}>{hm(new Date(new Date(x.at).getTime() + 9 * 3600e3).toISOString().slice(11, 16))}</span>
      </Link>
    </li>
  );
}

export default function InboxList() {
  const items = useInbox();
  const shops = useShops();
  const unread = items.filter((x) => !x.read).map((x) => x.id).join(",");
  // 이번에 열었을 때 안 읽었던 것 — 읽음 처리 뒤에도 이 화면을 보는 동안은 점을 남긴다
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!unread) return;
    setFresh((f) => new Set([...f, ...unread.split(",")]));
    const t = setTimeout(() => markRead(), 1500);
    return () => clearTimeout(t);
  }, [unread]);
  const dates = [...new Set(items.map((x) => x.date))];
  const many = new Set(items.map((x) => x.shopId)).size > 1;
  const todayK = kstDate(new Date());
  // 큰 카드 = 가게마다 가장 최근 브리핑 1장
  const big = new Set<string>();
  for (const x of items) if (x.kind === "daily" && ![...big].some((id) => id.split(":")[1] === x.shopId)) big.add(x.id);
  if (items.length === 0) {
    const on = shops.some((x) => x.rec.yajang === "yes");
    return (
      <p className={s.empty} data-testid="inbox-empty">
        <Icon name="clock" />
        <span>받은 알림 0건 · {on ? "영업하는 날 문 여는 1시간 전에 브리핑이 와요" : "가게에서 「야장 해요」를 켜면 알림이 시작돼요"}</span>
      </p>
    );
  }
  return (
    <>
      {dates.map((d) => {
        const day = items.filter((x) => x.date === d);
        const cards = day.filter((x) => big.has(x.id));
        const rows = day.filter((x) => !big.has(x.id));
        return (
          <section key={d} className={s.day}>
            {!cards.length && <h2 className={s.date}>{label(d)}</h2>}
            <ul className={s.list}>
              {cards.map((x) => <Brief key={x.id} x={x} rec={shops.find((y) => y.shopId === x.shopId)?.rec} fresh={fresh.has(x.id) || !x.read} today={x.date === todayK} />)}
              {rows.map((x) => <Row key={x.id} x={x} many={many} fresh={fresh.has(x.id) || !x.read} />)}
            </ul>
          </section>
        );
      })}
    </>
  );
}
