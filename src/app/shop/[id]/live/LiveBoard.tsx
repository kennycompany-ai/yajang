"use client";
// 골목 레이더 (T-192 → T-215 재디자인) — 가게에 켜 두는 대시보드. 화면 전체(머리말 덮음) · 스크롤 없음.
// 위: 얇은 띠(가게명 · 지금 시각 · 갱신) → 상태 띠(상태색 + 한 마디 + 금지 시각까지 남은 시간·진행 막대)
// 가운데: 같은 크기 카드 3장(인파 · 골목 활기 반원 게이지 · 날씨) / 아래: 오늘 밤 17~02시 타임라인 / 맨 아래: 출처 한 줄.
// 5분마다 /api/live/{id}. 인파 실측 선 = 이 브라우저가 받은 값(localStorage, 12시간), 예측 = 서울시 예측(점선), 강수확률 = 기상청 단기예보.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { korTime } from "@/lib/profile";
import type { Live } from "@/lib/live";
import s from "./live.module.css";

type Hist = { t: string; min: number; max: number; lvl: string };
const REFRESH = 5 * 60e3;
const LV = ["여유", "보통", "약간 붐빔", "붐빔"];
const VT_WORD: Record<string, string> = { 조용: "조용한 편", "평소 수준": "평소 수준", "평소보다 활기": "평소보다 활기" };
const PTY: Record<number, string> = { 0: "비·눈 없음", 1: "비", 2: "비·눈", 3: "눈", 5: "빗방울", 6: "빗방울·눈날림", 7: "눈날림" };
const num = (n: number) => n.toLocaleString("ko-KR");
const hm = (d: Date) => d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Seoul" });
const toMs = (t: string) => new Date(`${t.replace(" ", "T")}:00+09:00`).getTime(); // citydata "2026-12-19 04:15"
const kst = (d: Date) => { const k = new Date(d.getTime() + 9 * 3600e3); return k.getUTCHours() * 60 + k.getUTCMinutes(); };
/** 오늘 밤 축 위의 시각(시, 소수) — 낮 12시 전은 다음날 새벽으로 본다(24~) */
const nightH = (min: number) => { const h = min / 60; return h < 12 ? h + 24 : h; };
const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`);
const START = 17 * 60; // 진행 막대 시작 — 저녁 5시

function readHist(key: string): Hist[] {
  try { const v = JSON.parse(localStorage.getItem(key) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}

export default function LiveBoard({ shopId, name, gu, rule, stop, alert, first }: {
  shopId: string; name: string; gu: string | null; rule: "limit" | "free" | "ask"; stop: string | null; alert: string | null; first: Live;
}) {
  const [data, setData] = useState<Live>(first);
  const [okAt, setOkAt] = useState<Date>(() => new Date(first.at));
  const [down, setDown] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date(first.at));
  const [hist, setHist] = useState<Hist[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);
  const hkey = `yj.v1.live.${shopId}`;

  // 받은 인파 값을 이 브라우저에 쌓기 (같은 시각은 한 번, 12시간)
  useEffect(() => {
    const c = data.crowd;
    const h = readHist(hkey);
    if (c && !h.some((x) => x.t === c.time)) h.push({ t: c.time, min: c.min, max: c.max, lvl: c.lvl });
    const keep = h.filter((x) => toMs(x.t) > Date.now() - 12 * 3600e3).slice(-200);
    try { localStorage.setItem(hkey, JSON.stringify(keep)); } catch { /* 저장 못 해도 화면은 그대로 */ }
    setHist(keep);
  }, [data, hkey]);

  const pull = useCallback(async () => {
    try {
      const r = await fetch(`/api/live/${encodeURIComponent(shopId)}`, { cache: "no-store" });
      if (!r.ok) throw new Error(String(r.status));
      setData((await r.json()) as Live); setOkAt(new Date()); setDown(false);
    } catch {
      setDown(true);
    }
  }, [shopId]);

  useEffect(() => {
    setNow(new Date());
    const tick = setInterval(() => setNow(new Date()), 15e3);
    const poll = setInterval(pull, REFRESH);
    const onLine = () => pull();
    const onOff = () => setDown(true);
    const onVis = () => { if (document.visibilityState === "visible") pull(); };
    window.addEventListener("online", onLine);
    window.addEventListener("offline", onOff);
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(tick); clearInterval(poll); window.removeEventListener("online", onLine); window.removeEventListener("offline", onOff); document.removeEventListener("visibilitychange", onVis); };
  }, [pull]);

  // 화면 꺼짐 방지 (지원 안 되면 조용히 넘어감)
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

  async function fullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await boardRef.current?.requestFullscreen?.(); } catch { /* 못 써도 화면은 이미 꽉 참 */ }
  }

  const c = data.crowd, v = c?.vital ?? null, wx = data.wx;
  const cur = kst(now);

  // 상태 띠 — ok(바깥 영업 중) / warn(정리 준비, 30분 전부터) / stop(금지 시간)
  const st = useMemo(() => {
    if (rule === "free") return { tone: "ok", word: "시간 제한 없음", sub: `${gu ?? "구"} 조례상 바깥 영업 금지 시각 없음`, left: null as number | null, pct: null as number | null };
    if (rule !== "limit" || !stop) return { tone: "warn", word: "정리 시각 구청에 확인", sub: `${gu ?? "구청"}에 바깥 영업 시간을 물어보세요`, left: null, pct: null };
    const [h, m] = stop.split(":").map(Number);
    const end = h * 60 + m;
    const banEnd = 7 * 60; // 조례 금지 끝 — 아침 7시 (관악 일반주거 기준, 22시 금지는 6시)
    const morning = stop === "22:00" ? 6 * 60 : banEnd;
    const inBan = cur >= end || cur < morning;
    const range = `${korTime(stop)}~아침 ${morning / 60}시 금지 · 조례`;
    if (inBan) return { tone: "stop", word: "바깥 영업 금지 시간", sub: range, left: null, pct: null };
    const left = end - cur;
    const pct = cur >= START ? Math.min(1, (cur - START) / (end - START)) : 0;
    return { tone: left <= 30 ? "warn" : "ok", word: left <= 30 ? "정리 준비" : "바깥 영업 중", sub: `${korTime(stop)}까지`, left, pct, range };
  }, [rule, stop, gu, cur]);

  // 1시간 전 대비 — 지금 값보다 45~90분 앞선 값
  const before = useMemo(() => {
    if (!c) return null;
    const t = toMs(c.time);
    return [...hist].reverse().find((x) => toMs(x.t) <= t - 45 * 60e3 && toMs(x.t) >= t - 90 * 60e3) ?? null;
  }, [hist, c]);
  const trend = c && before ? (c.max > before.max ? "up" : c.max < before.max ? "down" : "same") : null;

  return (
    <div ref={boardRef} className={s.board} data-testid="live-board" data-tone={st.tone}>
      <header className={s.top}>
        <Link href={`/shop/${encodeURIComponent(shopId)}`} className={s.back} aria-label="가게 화면으로">←</Link>
        <b className={s.name}>{name}</b>
        <span className={s.badge} data-testid="live-badge">실시간 골목 레이더</span>
        <span className={s.clockNow} data-testid="live-now">{hm(now)}</span>
        <span className={s.upd} data-down={down ? "1" : undefined} data-testid="live-updated">{down ? `연결 끊김 · 마지막 ${hm(okAt)}` : `5분마다 갱신 · 마지막 ${hm(okAt)}`}</span>
        <button type="button" className={s.fsBtn} onClick={fullscreen} data-testid="dash-btn" aria-label="전체 화면">⛶</button>
      </header>

      <section className={s.status} data-tone={st.tone} data-testid="live-countdown" role={st.tone === "warn" ? "alert" : undefined}>
        <i className={s.dot} aria-hidden="true" />
        <b className={s.word}>{st.word}</b>
        {st.left != null ? (
          <span className={s.left}><span className={s.leftT}>{st.sub}</span> <b>{dur(st.left)}</b>{alert && <span className={s.leftT}> · {korTime(alert)} 알림</span>}</span>
        ) : <span className={s.leftT}>{st.sub}</span>}
        {st.pct != null && <span className={s.prog} aria-hidden="true"><i style={{ width: `${Math.round(st.pct * 100)}%` }} /></span>}
      </section>

      <div className={s.cards}>
        <section className={s.card} data-testid="live-crowd">
          <p className={s.cardT}>지금 동네 인파</p>
          {c ? (
            <>
              <p className={s.big}><span className={s.nw}>{num(c.min)}~{num(c.max)}<small>명</small></span></p>
              <p className={s.row}>
                <b className={s.lv} data-lvl={c.lvl}>{c.lvl}</b>
                {trend && <span className={s.trend} data-t={trend}>{trend === "up" ? "↑ 1시간 전보다" : trend === "down" ? "↓ 1시간 전보다" : "→ 1시간 전과 비슷"}</span>}
              </p>
              <div className={s.steps} aria-hidden="true">{LV.map((n, i) => <i key={n} data-on={i <= LV.indexOf(c.lvl) ? "1" : undefined} data-lvl={c.lvl} />)}</div>
              <p className={s.where}>{c.place} 근처</p>
            </>
          ) : <p className={s.none}>이 동네는 준비 중</p>}
        </section>

        <section className={s.card} data-testid="live-vital">
          <p className={s.cardT}>골목 활기</p>
          {v ? (
            <>
              <Gauge v={v.v} />
              <p className={s.row}><b className={s.vt} data-vt={v.level}>{VT_WORD[v.level]}</b>{v.payLvl && <span className={s.trend}>음식점 결제 「{v.payLvl}」</span>}</p>
            </>
          ) : <p className={s.none}>{c ? "근처 상권 자료 준비 중" : "이 동네는 준비 중"}</p>}
        </section>

        <section className={s.card} data-testid="live-weather">
          <p className={s.cardT}>지금 바깥 날씨</p>
          {wx ? (
            <>
              <p className={s.big}><span className={s.nw}>{wx.t1h ?? "—"}<small>℃</small></span></p>
              <ul className={s.wxRow}>
                <li><Ico k="rain" />{PTY[wx.pty] ?? "비·눈"}{wx.rn1 && wx.rn1 !== "0" ? ` ${wx.rn1}mm` : ""}</li>
                <li><Ico k="wind" />바람 {wx.wsd ?? "—"}m/s</li>
                {c?.pm10 && <li><Ico k="air" />미세 {c.pm10}{c.pm25 ? ` · 초미세 ${c.pm25}` : ""}</li>}
              </ul>
            </>
          ) : <p className={s.none}>날씨 불러오는 중</p>}
        </section>
      </div>

      <section className={s.flow} data-testid="live-flow">
        <p className={s.flowT}>{cur >= 17 * 60 || cur < 2 * 60 ? "오늘 밤" : "앞으로 12시간"} <span className={s.flowK}><i data-k="real" />인파(받은 값) <i data-k="fc" />인파 예측 <i data-k="pop" />강수확률{stop && <><i data-k="stop" />금지 시각</>}</span></p>
        <Timeline hist={hist} fcst={c?.fcst ?? []} pop={data.night?.line ?? []} ahead={data.night?.ahead ?? []} nowMin={cur} stop={stop} />
      </section>

      <footer className={s.foot}>
        <span>출처 · 인파·활기 서울시 실시간 도시데이터{c ? ` ${c.time.slice(11)}` : ""} · 날씨 기상청 초단기실황{wx ? ` ${wx.at}` : ""}{data.night ? ` · 강수확률 기상청 단기예보 ${data.night.issued.slice(11)} 발표` : ""}</span>
        <Link href={`/shop/${encodeURIComponent(shopId)}/daily`} className={s.link}>오늘 밤 예측 리포트 →</Link>
      </footer>
    </div>
  );
}

function Ico({ k }: { k: "rain" | "wind" | "air" }) {
  const d = k === "rain" ? "M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z" : k === "wind" ? "M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3" : "M4 12h4M10 12h10M6 7h8M16 7h2M6 17h12";
  return <svg viewBox="0 0 24 24" className={s.ico} aria-hidden="true"><path d={d} /></svg>;
}

/** 골목 활기 반원 게이지 — 0~100 (100 넘으면 끝에 붙임) */
function Gauge({ v }: { v: number }) {
  const p = Math.max(0, Math.min(1, v / 100));
  const a = Math.PI * (1 - p);
  const x = 60 + 48 * Math.cos(a), y = 60 - 48 * Math.sin(a);
  return (
    <svg viewBox="0 0 120 70" className={s.gauge} role="img" aria-label={`골목 활기 ${v}`}>
      <path d="M12 60 A48 48 0 0 1 108 60" className={s.gTrack} />
      {p > 0 && <path d={`M12 60 A48 48 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} className={s.gFill} />}
      <text x="60" y="58" textAnchor="middle" className={s.gNum}>{Math.min(v, 999)}</text>
      <text x="12" y="69" textAnchor="middle" className={s.gAx}>0</text>
      <text x="108" y="69" textAnchor="middle" className={s.gAx}>100</text>
    </svg>
  );
}

/** 오늘 밤 17~02시 고정 축 — 인파 실측(실선)·예측(점선), 강수확률 막대, 금지 시각(빨강), 지금 */
function Timeline({ hist, fcst, pop: popN, ahead, nowMin, stop }: { hist: Hist[]; fcst: { t: string; min: number; max: number }[]; pop: { t: number; pop: number | null }[]; ahead: { t: number; pop: number | null }[]; nowMin: number; stop: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [sz, setSz] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSz({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // 17~02시 안이면 오늘 밤 고정 축, 밖이면 지금부터 12시간 축 (값은 받은 것만)
  const night = nowMin >= 17 * 60 || nowMin < 2 * 60;
  const nh = Math.floor(nowMin / 60);
  // 낮 축은 마지막으로 받은 인파 시각(예: 05:40)이 보이도록 그 시각부터 — 받은 값 점이 축 밖으로 빠지지 않게
  const lastH = hist.length ? Math.max(...hist.map((x) => kst(new Date(toMs(x.t))) / 60).filter((h) => h <= nowMin / 60 && h > nowMin / 60 - 2)) : NaN;
  const H0 = night ? 17 : Number.isFinite(lastH) ? Math.min(nh, Math.floor(lastH)) : nh, H1 = night ? 26 : nh + 12;
  const toH = night ? nightH : (min: number) => min / 60;
  const hrOf = (h: number) => (night ? (h < 12 ? h + 24 : h) : h < nh ? h + 24 : h);
  const pop = night ? popN : ahead;
  const real = hist.map((x) => { const d = new Date(toMs(x.t)); return { h: toH(kst(d)), mid: (x.min + x.max) / 2 }; }).filter((p) => p.h >= H0 && p.h <= H1).sort((a, b) => a.h - b.h);
  const nowH = toH(nowMin);
  const fc = fcst.map((f) => ({ h: hrOf(Number(f.t)), mid: (f.min + f.max) / 2 })).filter((p) => p.h >= H0 && p.h <= H1 && p.h > (real.length ? real[real.length - 1].h : 0)).sort((a, b) => a.h - b.h);
  const all = [...real, ...fc];
  return (
    <div ref={box} className={s.tlBox}>
      {sz && sz.w > 0 && sz.h > 0 && (() => {
        const { w: W, h: Hh } = sz;
        const L = 52, R = 12, T = 10, B = 22;
        const ph = Hh - T - B;
        const x = (h: number) => L + ((h - H0) / (H1 - H0)) * (W - L - R);
        const maxV = all.length ? Math.max(...all.map((p) => p.mid)) : 0;
        const stepV = maxV > 0 ? niceStep(maxV / 3) : 0;
        const topV = stepV ? Math.ceil((maxV * 1.08) / stepV) * stepV : 1;
        // 강수확률 막대는 맨 아래 띠에 따로 두고, 인파 선은 그 위에만 그린다 (숫자·선 겹침 방지)
        const band = pop.some((p) => (p.pop ?? 0) > 0) ? Math.min(Math.max(ph * 0.28, 30), 56) : 0;
        const cph = ph - band;
        const y = (v: number) => T + cph - (v / topV) * cph * 0.86;
        const gap = (W - L - R) / (H1 - H0); // 한 시간 칸 너비(px)
        const every = gap < 40 ? 2 : 1; // 좁으면 시각·% 글자를 두 시간마다
        const ticks = stepV ? Array.from({ length: Math.floor(topV / stepV) + 1 }, (_, i) => i * stepV) : [];
        const line = (ps: { h: number; mid: number }[]) => ps.map((p, i) => `${i ? "L" : "M"}${x(p.h).toFixed(1)},${y(p.mid).toFixed(1)}`).join("");
        const lastReal = real[real.length - 1];
        const fcLine = lastReal ? [lastReal, ...fc] : fc;
        const bw = ((W - L - R) / (H1 - H0)) * 0.42;
        const sH = stop ? Number(stop.slice(0, 2)) + Number(stop.slice(3)) / 60 : null;
        const sX = sH == null ? null : [sH, sH + 24].find((v) => v >= H0 && v <= H1) ?? null;
        return (
          <svg width={W} height={Hh} className={s.tl} role="img" aria-label={night ? "오늘 밤 17시부터 새벽 2시까지 인파와 강수확률" : "지금부터 12시간 인파 예측과 강수확률"}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className={t === 0 ? s.base : s.grid} />
                {t > 0 && <text x={L - 8} y={y(t) + 4} textAnchor="end" className={s.ax}>{t >= 10000 ? `${(t / 10000).toFixed(t % 10000 ? 1 : 0)}만` : num(t)}</text>}
              </g>
            ))}
            {band > 0 && <line x1={L} x2={W - R} y1={T + ph} y2={T + ph} className={s.grid} />}
            {pop.filter((p) => p.pop != null && p.pop > 0 && p.t >= H0 && p.t <= H1).map((p) => {
              const bh = ((p.pop ?? 0) / 100) * (band - 16);
              return <g key={p.t}><rect x={x(p.t) - bw / 2} y={T + ph - bh} width={bw} height={bh} className={s.popBar}><title>{p.t % 24}시 강수확률 {p.pop}%</title></rect>{(p.t - H0) % every === 0 && !(nowH >= H0 && nowH <= H1 && Math.abs(p.t - nowH) < 0.35) && <text x={x(p.t)} y={T + ph - bh - 4} textAnchor="middle" className={s.popT}>{p.pop}%</text>}</g>;
            })}
            {sX != null && <><line x1={x(sX)} x2={x(sX)} y1={T} y2={T + ph} className={s.stopLine} /><text x={x(sX) + 6} y={T + 12} className={s.stopT}>{sH}시 금지</text></>}
            {fcLine.length > 1 && <path d={line(fcLine)} className={s.fcLine} />}
            {fc.map((p) => <circle key={`f${p.h}`} cx={x(p.h)} cy={y(p.mid)} r={3.5} className={s.fcDot}><title>{p.h % 24}시 예측 약 {num(Math.round(p.mid))}명</title></circle>)}
            {real.length > 1 && <path d={line(real)} className={s.realLine} />}
            {real.map((p, i) => <circle key={`r${i}`} cx={x(p.h)} cy={y(p.mid)} r={real.length > 1 ? 3 : 5} className={s.realDot} />)}
            {nowH >= H0 && nowH <= H1 && <><line x1={x(nowH)} x2={x(nowH)} y1={T} y2={T + ph} className={s.nowLine} /><text x={x(nowH)} y={Hh - 6} textAnchor="middle" className={s.axNow}>지금</text></>}
            {Array.from({ length: H1 - H0 + 1 }, (_, i) => H0 + i).filter((h) => (h - H0) % every === 0 && !(nowH >= H0 && Math.abs(h - nowH) < (every === 2 ? 0.9 : 0.4))).map((h) => (
              <text key={h} x={x(h)} y={Hh - 6} textAnchor="middle" className={s.ax}>{h % 24}시</text>
            ))}
            {!all.length && <text x={(L + W) / 2} y={T + ph / 2} textAnchor="middle" className={s.ax}>인파 예측 준비 중</text>}
          </svg>
        );
      })()}
    </div>
  );
}

function niceStep(raw: number) {
  const p = 10 ** Math.floor(Math.log10(raw));
  const n = raw / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
