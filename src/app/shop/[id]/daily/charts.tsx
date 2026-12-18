// 상세 보고서 차트 — 인라인 SVG(서버에서 그림, 라이브러리 없음, PDF 인쇄에 그대로 나옴).
// 규칙(dataviz): 한 차트에 y축 하나(기온과 강수확률은 위아래 두 칸으로 나눔) · 얇은 표시 · 숫자는 골라서만 · 마우스를 올리면 <title> 풍선.
// 색: 웹 토큰(ink·rule·paper·seal·road) + 보고서 전용 teal/amber/red (daily.module.css 의 --d-*). 처음 열릴 때 차오르는 효과는 CSS(.grow·.draw·.swing),
// prefers-reduced-motion 이면 끄고 인쇄에서는 최종 상태.
import { hourOk, type NightRow } from "@/lib/kma";
import { SLOT_NAMES } from "@/lib/crowd";
import { korTime } from "@/lib/profile";
import s from "./daily.module.css";

const man = (n: number) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만` : n.toLocaleString("ko-KR"));
const hh = (h: number) => (h === 24 ? "24시" : `${h}시`);

/** 위가 둥근 막대 (아래는 기준선에 붙음) */
function topRound(x: number, y: number, w: number, h: number, r = 3) {
  if (h <= 0) return "";
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

/* ───────── 한눈에: 단계 막대 ───────── */
export type Step = { label: string; tone: string };
export function StepMeter({ steps, on, name }: { steps: Step[]; on: number; name: string }) {
  return (
    <div className={s.meter} role="img" aria-label={`${name}: ${steps[on]?.label ?? "준비 중"}`}>
      {steps.map((st, i) => (
        <span key={st.label} className={s.seg} data-on={i === on ? "1" : undefined} data-tone={st.tone} style={{ animationDelay: `${i * 90}ms` }}>
          <i />
          <em>{st.label}</em>
        </span>
      ))}
    </div>
  );
}

/* ───────── 오늘 밤 타임라인 17~24시 ───────── */
export function NightTimeline({ line, stop, alert }: { line: NightRow[]; stop: string | null; alert: string | null }) {
  const W = 340, L = 30, R = 14;
  const hours = [17, 18, 19, 20, 21, 22, 23, 24];
  const step = (W - L - R) / 7;
  const x = (h: number) => L + (h - 17) * step;
  const pts = line.filter((r) => r.tmp != null).map((r) => ({ h: Number(r.t), t: r.tmp as number, r }));
  if (!pts.length) return null;
  const tMin = Math.min(...pts.map((p) => p.t)), tMax = Math.max(...pts.map((p) => p.t));
  const mid = (tMin + tMax) / 2, span = Math.max(6, tMax - tMin + 2);
  const A0 = 40, AH = 76; // 기온 칸
  const yT = (t: number) => A0 + AH - ((t - (mid - span / 2)) / span) * AH;
  const B0 = 140, BH = 44; // 강수확률 칸
  const yP = (p: number) => B0 + BH - (p / 100) * BH;
  const stopH = stop ? Number(stop.slice(0, 2)) + Number(stop.slice(3)) / 60 : null;
  const alertH = alert ? Number(alert.slice(0, 2)) + Number(alert.slice(3)) / 60 : null;
  // 바깥 영업 권장 띠 = 판단 기준의 「권하지 않음」 조건이 없는 시각, 금지 시각 전까지
  const ok = line.filter((r) => hourOk(r) && (stopH == null || Number(r.t) < stopH)).map((r) => Number(r.t));
  const bands: [number, number][] = [];
  for (const h of ok) {
    const last = bands[bands.length - 1];
    if (last && last[1] === h - 1) last[1] = h; else bands.push([h, h]);
  }
  const bx = (h: number, side: -1 | 1) => Math.min(W - R, Math.max(L, x(h) + (side * step) / 2));
  const path = pts.map((p, i) => `${i ? "L" : "M"}${x(p.h).toFixed(1)},${yT(p.t).toFixed(1)}`).join("");
  const pick = new Set([pts[0], pts[pts.length - 1], pts.find((p) => p.t === tMin), pts.find((p) => p.t === tMax)]);
  return (
    <figure className={s.fig}>
      <svg viewBox={`0 0 ${W} 222`} className={s.svg} role="img" aria-label={`오늘 밤 17~24시 기온·강수확률${stop ? `, ${korTime(stop)} 바깥 영업 금지` : ""}`}>
        {bands.map(([a, b]) => (
          <rect key={a} x={bx(a, -1)} y={A0 - 8} width={bx(b, 1) - bx(a, -1)} height={B0 + BH - A0 + 8} className={s.okBand}>
            <title>{`${hh(a)}~${hh(b + 1 > 24 ? 24 : b + 1)} 바깥 영업 권장`}</title>
          </rect>
        ))}
        {/* 칸 이름 */}
        <text x={L} y={12} className={s.axT}>기온 ℃</text>
        <text x={L} y={B0 - 8} className={s.axT}>강수확률 %</text>
        {/* 기온 칸 */}
        <line x1={L} x2={W - R} y1={A0 + AH} y2={A0 + AH} className={s.base} />
        {tMin < 0 && tMax >= 0 && <line x1={L} x2={W - R} y1={yT(0)} y2={yT(0)} className={s.zero} />}
        {tMin < 0 && tMax >= 0 && <text x={L - 4} y={yT(0) + 4} textAnchor="end" className={s.axT}>0°</text>}
        <path d={path} className={`${s.tline} ${s.draw}`} pathLength={1} />
        {pts.map((p) => (
          <g key={p.h}>
            <circle cx={x(p.h)} cy={yT(p.t)} r={4} className={s.tdot} />
            <circle cx={x(p.h)} cy={yT(p.t)} r={12} className={s.hit}><title>{`${hh(p.h)} ${p.t}℃ · 강수확률 ${p.r.pop ?? "—"}% · 바람 ${p.r.wsd ?? "—"}m/s`}</title></circle>
            {pick.has(p) && <text x={x(p.h)} y={yT(p.t) - 9} textAnchor="middle" className={s.val}>{p.t}°</text>}
          </g>
        ))}
        {/* 강수확률 칸 */}
        <line x1={L} x2={W - R} y1={B0 + BH} y2={B0 + BH} className={s.base} />
        {line.map((r, i) => {
          const h = Number(r.t), p = r.pop ?? 0, bw = step * 0.46;
          return (
            <g key={r.t}>
              <path d={topRound(x(h) - bw / 2, yP(p), bw, B0 + BH - yP(p))} className={`${s.pbar} ${s.grow}`} style={{ animationDelay: `${(h - 17) * 50}ms` }}>
                <title>{`${hh(h)} 강수확률 ${p}%`}</title>
              </path>
              {p > 0 && (i === 0 || p !== (line[i - 1].pop ?? 0)) && <text x={x(h)} y={yP(p) - 4} textAnchor="middle" className={s.val}>{p}</text>}
            </g>
          );
        })}
        {/* 금지 시각 · 알림 */}
        {alertH != null && alertH >= 17 && alertH <= 24 && (
          <g transform={`translate(${x(alertH)},${A0 - 12})`} className={s.bell}>
            <path d="M0,-6a4,4 0 0 1 4,4v3l2,2h-12l2,-2v-3a4,4 0 0 1 4,-4z" />
            <circle cx={0} cy={3.5} r={1.4} />
            <title>{`${korTime(alert!)} 「30분 뒤 종료」 알림`}</title>
          </g>
        )}
        {stopH != null && stopH >= 17 && stopH <= 24 && (
          <g>
            <line x1={x(stopH)} x2={x(stopH)} y1={A0 - 4} y2={B0 + BH} className={s.stopLine} />
            <text x={x(stopH) - 4} y={A0 + 8} textAnchor="end" className={s.stopT}>{korTime(stop!)} 금지</text>
          </g>
        )}
        {/* 시각 축 */}
        {hours.map((h) => <text key={h} x={x(h)} y={B0 + BH + 18} textAnchor="middle" className={s.axT}>{hh(h)}</text>)}
      </svg>
      <figcaption className={s.legend}>
        <span><i className={s.kOk} />바깥 영업 권장 시각</span>
        {stop && <span><i className={s.kStop} />조례 금지 시각</span>}
        {alert && <span><i className={s.kBell} />정리 알림</span>}
      </figcaption>
    </figure>
  );
}

/* ───────── 동네 인파 — 지금 + 앞으로 12시간 예측 범위 ───────── */
const LV = ["여유", "보통", "약간 붐빔", "붐빔"];
export function CrowdBars({ now, fcst }: { now: { lvl: string; min: number; max: number; time: string }; fcst: { t: string; lvl: string; min: number; max: number }[] }) {
  const items = [{ t: "지금", lvl: now.lvl, min: now.min, max: now.max }, ...fcst.slice(0, 12).map((f) => ({ ...f, t: `${Number(f.t)}시` }))];
  const W = 340, L = 34, R = 6, T = 16, H = 110;
  const top = Math.max(...items.map((i) => i.max)) * 1.08;
  const y = (v: number) => T + H - (v / top) * H;
  const step = (W - L - R) / items.length;
  const bw = Math.min(14, step * 0.55);
  return (
    <figure className={s.fig}>
      <svg viewBox={`0 0 ${W} ${T + H + 26}`} className={s.svg} role="img" aria-label={`인구 지금 ${man(now.min)}~${man(now.max)}명, 앞으로 12시간 예측`}>
        <line x1={L} x2={W - R} y1={T + H} y2={T + H} className={s.base} />
        <line x1={L} x2={W - R} y1={y(top / 1.08)} y2={y(top / 1.08)} className={s.grid} />
        <text x={L - 4} y={y(top / 1.08) + 4} textAnchor="end" className={s.axT}>{man(Math.round(top / 1.08))}</text>
        <text x={L - 4} y={T + H + 4} textAnchor="end" className={s.axT}>0</text>
        {items.map((it, i) => {
          const cx = L + step * (i + 0.5);
          const y1 = y(it.max), y2 = y(it.min);
          return (
            <g key={i}>
              <path d={topRound(cx - bw / 2, y1, bw, T + H - y1)} className={`${s.ccol} ${s.grow}`} data-lvl={it.lvl} style={{ animationDelay: `${i * 40}ms` }} />
              <rect x={cx - bw / 2} y={y1} width={bw} height={Math.max(4, y2 - y1)} rx={3} className={`${s.cbar} ${s.grow}`} data-lvl={it.lvl} data-now={i === 0 ? "1" : undefined} style={{ animationDelay: `${i * 40}ms` }}>
                <title>{`${it.t} ${it.lvl} · ${man(it.min)}~${man(it.max)}명 (서울시 예측 범위)`}</title>
              </rect>
              {(i === 0 || i % 2 === 0) && <text x={cx} y={T + H + 16} textAnchor="middle" className={i === 0 ? s.axNow : s.axT}>{it.t}</text>}
            </g>
          );
        })}
      </svg>
      <figcaption className={s.legend}>
        {LV.map((l) => <span key={l}><i className={s.kLv} data-lvl={l} />{l}</span>)}
      </figcaption>
    </figure>
  );
}

/* ───────── 골목 활기 — 반원 게이지 (숫자는 보이지 않음) ───────── */
export function VitalGauge({ v, level }: { v: number; level: string }) {
  const MAX = 150, cx = 110, cy = 118, r = 80;
  const pt = (val: number, rr = r) => {
    const a = Math.PI * (1 - Math.min(val, MAX) / MAX);
    return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)];
  };
  const arc = (a: number, b: number) => {
    const [x1, y1] = pt(a), [x2, y2] = pt(b);
    return `M${x1.toFixed(1)},${y1.toFixed(1)}A${r},${r} 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)}`;
  };
  const deg = (Math.min(v, MAX) / MAX) * 180 - 90;
  const on = level === "조용" ? 0 : level === "평소 수준" ? 1 : 2;
  const zones: [number, number, string, string][] = [[0, 59, "z1", "조용"], [61, 99, "z2", "평소"], [101, MAX, "z3", "활기"]];
  return (
    <svg viewBox="0 0 220 132" className={s.gauge} role="img" aria-label={`골목 활기 ${level}`}>
      {zones.map(([a, b, k, lab], i) => {
        const [lx, ly] = pt((a + b) / 2, r + 22);
        return (
          <g key={k}>
            <path d={arc(a, b)} className={s.zone} data-z={k} data-on={i === on ? "1" : undefined} />
            <text x={lx} y={ly + 4} textAnchor="middle" className={s.zoneT} data-on={i === on ? "1" : undefined}>{lab}</text>
          </g>
        );
      })}
      <g className={s.swing} style={{ ["--deg" as string]: `${deg}deg` }}>
        <line x1={cx} y1={cy} x2={cx} y2={cy - r + 22} className={s.needle} />
      </g>
      <circle cx={cx} cy={cy} r={7} className={s.hub} />
    </svg>
  );
}

/* ───────── 이 골목 밤 비중 vs 서울 중앙값 ───────── */
export function NightCompare({ night, median, name }: { night: number; median: number; name: string }) {
  const top = Math.max(night, median) * 1.15;
  const rows = [{ k: "here", label: `이 골목 (${name})`, v: night }, { k: "seoul", label: "서울 상권 중앙값", v: median }];
  return (
    <div className={s.cmp} role="img" aria-label={`21~24시 외식 비중 이 골목 ${night}%, 서울 중앙값 ${median}%`}>
      {rows.map((r) => (
        <div key={r.k} className={s.cmpRow} data-k={r.k}>
          <span className={s.cmpL}>{r.label}</span>
          <span className={s.cmpTrack}><span className={`${s.cmpFill} ${s.growX}`} style={{ width: `${(r.v / top) * 100}%` }} title={`${r.v}%`} /></span>
          <b className={s.cmpV}>{r.v}%</b>
        </div>
      ))}
    </div>
  );
}

/* ───────── 상권 시간대 6칸 외식 비중 ───────── */
export function SlotBars({ slots }: { slots: number[] }) {
  const W = 340, L = 6, R = 6, T = 18, H = 84;
  const top = Math.max(...slots) * 1.1;
  const step = (W - L - R) / 6, bw = step * 0.56;
  return (
    <svg viewBox={`0 0 ${W} ${T + H + 22}`} className={s.svg} role="img" aria-label={`시간대별 외식 비중 ${slots.map((v, i) => `${SLOT_NAMES[i]}시 ${v}%`).join(", ")}`}>
      <line x1={L} x2={W - R} y1={T + H} y2={T + H} className={s.base} />
      {slots.map((v, i) => {
        const cx = L + step * (i + 0.5), h = (v / top) * H;
        return (
          <g key={i}>
            <path d={topRound(cx - bw / 2, T + H - h, bw, h)} className={`${s.sbar} ${s.grow}`} data-hot={i === 5 ? "1" : undefined} style={{ animationDelay: `${i * 60}ms` }}>
              <title>{`${SLOT_NAMES[i]}시 외식 비중 ${v}%`}</title>
            </path>
            <text x={cx} y={T + H - h - 5} textAnchor="middle" className={i === 5 ? s.valHot : s.val}>{v}%</text>
            <text x={cx} y={T + H + 15} textAnchor="middle" className={i === 5 ? s.axNow : s.axT}>{SLOT_NAMES[i]}</text>
          </g>
        );
      })}
    </svg>
  );
}
