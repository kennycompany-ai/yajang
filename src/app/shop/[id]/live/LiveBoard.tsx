"use client";
// 골목 레이더 화면 (T-192) — 밤 테마 · 큰 글씨 · 390 세로 한 화면 · 가로(휴대폰·태블릿) 배치 · 대시보드 모드(전체 화면 + 화면 꺼짐 방지 + 머리줄 숨김).
// 5분마다 /api/live/{id}. 실패하면 마지막 값 + 「연결 끊김 · 마지막 갱신 hh:mm」. 단계가 바뀐 카드는 테두리가 잠깐 깜빡인다.
// 정리 30분 전부터 위쪽 빨간 띠(소리 없음). 흐름 선 = 이 브라우저가 받은 값(localStorage, 3시간) + 서울시 예측(점선).
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { korTime } from "@/lib/profile";
import type { Live } from "@/lib/live";
import s from "./live.module.css";

type Hist = { t: string; min: number; max: number; lvl: string };
const REFRESH = 5 * 60e3;
const LV = ["여유", "보통", "약간 붐빔", "붐빔"];
const VT = ["조용", "평소 수준", "평소보다 활기"];
const VT_WORD: Record<string, string> = { 조용: "조용한 편", "평소 수준": "평소 수준", "평소보다 활기": "평소보다 활기" };
const PTY: Record<number, string> = { 0: "비·눈 없음", 1: "비", 2: "비·눈", 3: "눈", 5: "빗방울", 6: "빗방울·눈날림", 7: "눈날림" };
const man = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만` : n.toLocaleString("ko-KR"));
const hm = (d: Date) => d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Seoul" });
const toMs = (t: string) => new Date(`${t.replace(" ", "T")}:00+09:00`).getTime(); // citydata "2026-12-19 04:15"

function readHist(key: string): Hist[] {
  try { const v = JSON.parse(localStorage.getItem(key) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}

/** 남은 시간 — 금지 시각(hh:mm, 한국 시간)까지. 이미 지났거나 새벽이면 null */
function leftMin(stop: string, now: Date): number | null {
  const k = new Date(now.getTime() + 9 * 3600e3);
  const cur = k.getUTCHours() * 60 + k.getUTCMinutes();
  const [h, m] = stop.split(":").map(Number);
  const end = h * 60 + m;
  if (cur < 6 * 60 || cur >= end) return null;
  return end - cur;
}
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`);

export default function LiveBoard({ shopId, name, gu, rule, stop, alert, first }: {
  shopId: string; name: string; gu: string | null; rule: "limit" | "free" | "ask"; stop: string | null; alert: string | null; first: Live;
}) {
  const [data, setData] = useState<Live>(first);
  const [okAt, setOkAt] = useState<Date>(() => new Date(first.at));
  const [down, setDown] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date(first.at));
  const [hist, setHist] = useState<Hist[]>([]);
  const [dash, setDash] = useState(false);
  const [exitShow, setExitShow] = useState(false);
  const [flash, setFlash] = useState<Record<string, boolean>>({});
  const prev = useRef<{ crowd?: string; vital?: string; wx?: string }>({});
  const boardRef = useRef<HTMLDivElement>(null);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);
  const hkey = `yj.v1.live.${shopId}`;

  // 단계 바뀜 → 그 카드만 3초 깜빡임
  useEffect(() => {
    const cur = { crowd: data.crowd?.lvl, vital: data.crowd?.vital?.level, wx: data.wx ? String(data.wx.pty) : undefined };
    const changed: Record<string, boolean> = {};
    (Object.keys(cur) as (keyof typeof cur)[]).forEach((k) => { if (prev.current[k] && cur[k] && prev.current[k] !== cur[k]) changed[k] = true; });
    prev.current = cur;
    if (Object.keys(changed).length) {
      setFlash(changed);
      const t = setTimeout(() => setFlash({}), 3200);
      return () => clearTimeout(t);
    }
  }, [data]);

  // 받은 인파 값을 이 브라우저에 쌓기 (같은 시각은 한 번, 3시간만)
  useEffect(() => {
    const c = data.crowd;
    const h = readHist(hkey);
    if (c && !h.some((x) => x.t === c.time)) h.push({ t: c.time, min: c.min, max: c.max, lvl: c.lvl });
    const keep = h.filter((x) => toMs(x.t) > Date.now() - 3 * 3600e3).slice(-60);
    try { localStorage.setItem(hkey, JSON.stringify(keep)); } catch { /* 저장 못 해도 화면은 그대로 */ }
    setHist(keep);
  }, [data, hkey]);

  const pull = useCallback(async () => {
    try {
      const r = await fetch(`/api/live/${encodeURIComponent(shopId)}`, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as Live;
      setData(j); setOkAt(new Date()); setDown(false);
    } catch {
      setDown(true);
    }
  }, [shopId]);

  useEffect(() => {
    setNow(new Date());
    const tick = setInterval(() => setNow(new Date()), 20e3);
    const poll = setInterval(pull, REFRESH);
    const onLine = () => pull();
    const onVis = () => { if (document.visibilityState === "visible") pull(); };
    window.addEventListener("online", onLine);
    window.addEventListener("offline", () => setDown(true));
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(tick); clearInterval(poll); window.removeEventListener("online", onLine); document.removeEventListener("visibilitychange", onVis); };
  }, [pull]);

  // 화면 꺼짐 방지 — 레이더가 열려 있는 동안 (지원 안 되면 조용히 넘어감)
  useEffect(() => {
    let gone = false;
    const lock = async () => {
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
        if (nav.wakeLock && document.visibilityState === "visible" && !gone) wake.current = await nav.wakeLock.request("screen");
      } catch { /* 지원 안 됨·거절 */ }
    };
    lock();
    const onVis = () => { if (document.visibilityState === "visible") lock(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { gone = true; document.removeEventListener("visibilitychange", onVis); wake.current?.release().catch(() => {}); };
  }, []);

  async function enterDash() {
    setDash(true);
    try { await boardRef.current?.requestFullscreen?.(); } catch { /* 전체 화면을 못 써도 덮개로 채움 */ }
  }
  async function exitDash() {
    setDash(false); setExitShow(false);
    try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* 무시 */ }
  }
  useEffect(() => {
    const onFs = () => { if (!document.fullscreenElement) setDash(false); };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);
  useEffect(() => {
    if (!exitShow) return;
    const t = setTimeout(() => setExitShow(false), 4000);
    return () => clearTimeout(t);
  }, [exitShow]);

  const c = data.crowd, v = c?.vital ?? null, wx = data.wx;
  const left = stop ? leftMin(stop, now) : null;
  const warn = left != null && left <= 30;
  // 10분 전 대비 — 지금 값보다 8분 이상 앞선 가장 최근 값
  const before = useMemo(() => {
    if (!c) return null;
    const cur = toMs(c.time);
    return [...hist].reverse().find((x) => toMs(x.t) <= cur - 8 * 60e3 && toMs(x.t) >= cur - 30 * 60e3) ?? null;
  }, [hist, c]);
  const trend = c && before ? (c.max > before.max ? "up" : c.max < before.max ? "down" : "same") : null;

  return (
    <div ref={boardRef} className={s.board} data-dash={dash ? "1" : undefined} data-testid="live-board" onClick={() => dash && setExitShow(true)}>
      {warn && <div className={s.band} role="alert" data-testid="live-warn">{left}분 뒤 바깥 영업 종료 — 정리 시작</div>}
      {dash && exitShow && <button type="button" className={s.exit} onClick={(e) => { e.stopPropagation(); exitDash(); }}>대시보드 나가기</button>}

      <div className={s.in}>
      <header className={s.top}>
        <p className={s.who}><span className={s.badge} data-testid="live-badge">유료 · 실시간 골목 레이더</span><b>{name}</b></p>
        {!dash && <button type="button" className={s.dashBtn} onClick={enterDash} data-testid="dash-btn">대시보드 모드</button>}
      </header>

      <section className={s.clock} data-rule={rule} data-warn={warn ? "1" : undefined} data-testid="live-countdown">
        {rule === "limit" && stop ? (
          left != null ? (
            <><p className={s.clockL}>바깥 영업 종료까지</p><p className={s.clockV}>{dur(left)}</p><p className={s.clockS}>{korTime(stop)} 금지 · {korTime(alert!)} 알림</p></>
          ) : (
            <><p className={s.clockL}>지금은</p><p className={s.clockV}>바깥 영업 금지 시간</p><p className={s.clockS}>{korTime(stop)}부터 · 조례</p></>
          )
        ) : rule === "free" ? (
          <><p className={s.clockL}>정리 시각</p><p className={s.clockV}>시간 제한 없음</p><p className={s.clockS}>{gu ?? "구"} 조례상 금지 시각 없음</p></>
        ) : (
          <><p className={s.clockL}>정리 시각</p><p className={s.clockV}>구청에 확인</p><p className={s.clockS}>{gu ?? "구청"}에 바깥 영업 시간을 물어보세요</p></>
        )}
      </section>

      <div className={s.cards}>
        <section className={s.card} data-flash={flash.crowd ? "1" : undefined} data-testid="live-crowd">
          <p className={s.cardT}>지금 동네 인파</p>
          {c ? (
            <>
              <p className={s.big} data-lvl={c.lvl}>{c.lvl}</p>
              <Steps names={LV} on={LV.indexOf(c.lvl)} kind="lv" />
              <p className={s.sub}>
                {man(c.min)}~{man(c.max)}명
                {trend && <span className={s.trend} data-t={trend}>{trend === "up" ? " ↑ 10분 전보다 늘어남" : trend === "down" ? " ↓ 10분 전보다 줄어듦" : " → 10분 전과 같음"}</span>}
              </p>
              <p className={s.tiny}>{c.place} 근처 · {c.time.slice(11)} 서울시</p>
            </>
          ) : <p className={s.none}>이 동네는 준비 중</p>}
        </section>

        <section className={s.card} data-flash={flash.vital ? "1" : undefined} data-testid="live-vital">
          <p className={s.cardT}>지금 골목 활기</p>
          {v ? (
            <>
              <p className={s.big} data-vt={v.level}>{VT_WORD[v.level]}</p>
              <Steps names={["조용", "평소", "활기"]} on={VT.indexOf(v.level)} kind="vt" />
              <p className={s.sub}>{v.payLvl ? `음식 결제 「${v.payLvl}」` : "음식 결제 단계 없음 · 인파로 계산"}</p>
              <p className={s.tiny}>{v.time.slice(6)} 서울시</p>
            </>
          ) : <p className={s.none}>{c ? "근처 상권 자료 준비 중" : "이 동네는 준비 중"}</p>}
        </section>

        <section className={s.card} data-flash={flash.wx ? "1" : undefined} data-testid="live-weather">
          <p className={s.cardT}>지금 바깥 날씨</p>
          {wx ? (
            <>
              <p className={s.big} data-cold={wx.t1h != null && wx.t1h < 0 ? "1" : undefined}>{wx.t1h ?? "—"}℃</p>
              <p className={s.sub}>{PTY[wx.pty] ?? "비·눈"}{wx.rn1 && wx.rn1 !== "0" ? ` ${wx.rn1}mm` : ""} · 바람 {wx.wsd ?? "—"}m/s</p>
              {c?.pm25 && <p className={s.chips}><span data-a={c.pm25}>초미세 {c.pm25}</span>{c.pm10 && <span data-a={c.pm10}>미세 {c.pm10}</span>}</p>}
              <p className={s.tiny}>기상청 {wx.at}</p>
            </>
          ) : <p className={s.none}>날씨 불러오는 중</p>}
        </section>
      </div>

      <section className={s.flow} data-testid="live-flow">
        <p className={s.cardT}>인파 흐름 <span className={s.flowK}><i data-k="real" />이 화면이 받은 값 <i data-k="fc" />서울시 예측</span></p>
        {c ? <Flow hist={hist} fcst={c.fcst} nowT={c.time} /> : <p className={s.none}>준비 중</p>}
      </section>

      <footer className={s.foot}>
        <span data-down={down ? "1" : undefined} data-testid="live-updated">{down ? `연결 끊김 · 마지막 갱신 ${hm(okAt)}` : `마지막 갱신 ${hm(okAt)} · 5분마다 자동`}</span>
        {!dash && <Link href={`/shop/${encodeURIComponent(shopId)}/daily`} className={s.link}>오늘 밤 예측 리포트 →</Link>}
      </footer>
      </div>
    </div>
  );
}

function Steps({ names, on, kind }: { names: string[]; on: number; kind: "lv" | "vt" }) {
  return (
    <div className={s.steps} data-kind={kind} aria-hidden="true">
      {names.map((n, i) => <i key={n} data-i={i} data-on={i === on ? "1" : undefined} data-past={i < on ? "1" : undefined} />)}
    </div>
  );
}

/** 인파 흐름 — 받은 값(실선, 범위 가운데) 지난 2시간 + 서울시 예측(점선) 앞으로 3시간. y축 하나 */
function Flow({ hist, fcst, nowT }: { hist: Hist[]; fcst: { t: string; min: number; max: number }[]; nowT: string }) {
  const W = 340, H = 92, L = 34, R = 8, T = 8;
  const nowMs = toMs(nowT);
  const from = nowMs - 2 * 3600e3, to = nowMs + 3 * 3600e3;
  const day = nowT.slice(0, 10);
  const fc = fcst.map((f) => {
    let ms = toMs(`${day} ${f.t}:00`);
    if (ms < nowMs - 3600e3) ms += 24 * 3600e3; // 자정 넘김
    return { ms, mid: (f.min + f.max) / 2 };
  }).filter((f) => f.ms > nowMs && f.ms <= to);
  const real = hist.map((h) => ({ ms: toMs(h.t), mid: (h.min + h.max) / 2 })).filter((h) => h.ms >= from && h.ms <= nowMs);
  const all = [...real, ...fc];
  if (!all.length) return null;
  const top = Math.max(...all.map((p) => p.mid)) * 1.15, bot = Math.min(...all.map((p) => p.mid)) * 0.8;
  const x = (ms: number) => L + ((ms - from) / (to - from)) * (W - L - R);
  const y = (v: number) => T + H - ((v - bot) / (top - bot || 1)) * H;
  const line = (ps: { ms: number; mid: number }[]) => ps.map((p, i) => `${i ? "L" : "M"}${x(p.ms).toFixed(1)},${y(p.mid).toFixed(1)}`).join("");
  const lastReal = real[real.length - 1];
  const fcLine = lastReal ? [lastReal, ...fc] : fc;
  const ticks: number[] = [];
  for (let ms = Math.ceil(from / 3600e3) * 3600e3; ms <= to; ms += 3600e3) ticks.push(ms);
  return (
    <svg viewBox={`0 0 ${W} ${T + H + 18}`} className={s.flowSvg} role="img" aria-label="인파 흐름 — 지난 2시간 받은 값과 앞으로 3시간 서울시 예측">
      <line x1={x(nowMs)} x2={x(nowMs)} y1={T} y2={T + H} className={s.nowLine} />
      <text x={L - 4} y={y(top / 1.15) + 4} textAnchor="end" className={s.ax}>{man(Math.round(top / 1.15))}</text>
      <line x1={L} x2={W - R} y1={T + H} y2={T + H} className={s.base} />
      {fcLine.length > 1 && <path d={line(fcLine)} className={s.fcLine} />}
      {fc.map((p) => <circle key={p.ms} cx={x(p.ms)} cy={y(p.mid)} r={3} className={s.fcDot} />)}
      {real.length > 1 && <path d={line(real)} className={s.realLine} />}
      {real.map((p) => <circle key={p.ms} cx={x(p.ms)} cy={y(p.mid)} r={real.length > 1 ? 3 : 5} className={s.realDot} />)}
      {ticks.filter((ms) => Math.abs(ms - nowMs) > 20 * 60e3).map((ms) => <text key={ms} x={x(ms)} y={T + H + 14} textAnchor="middle" className={s.ax}>{Number(hm(new Date(ms)).slice(0, 2))}시</text>)}
      <text x={x(nowMs)} y={T + H + 14} textAnchor="middle" className={s.axNow}>지금</text>
    </svg>
  );
}
