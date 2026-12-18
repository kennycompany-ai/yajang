// 사장님 화면 공통 부품 (T159 §7-2) — web 소유. app 은 import 만 한다(고칠 점은 web 에 요청).
// 모두 hook 없음(서버 컴포넌트에서 바로 사용 가능). 스타일 = owner.module.css.
import Link from "next/link";
import Icon, { type IconName } from "./Icon";
import PrintAction from "./PrintAction";
import s from "./owner.module.css";

export { Icon, type IconName };
export const ownerStyles = s;

/** 화면 감싸기 — 18px·줄 간격 1.6·keep-all */
export function OwnerPage({ children }: { children: React.ReactNode }) {
  return <div className={s.root}>{children}</div>;
}

const STEPS = ["확인", "준비", "신고", "영업"] as const;
/** 1 확인 → 2 준비 → 3 신고 → 4 영업 — now = 지금 단계(1~4) */
export function StepBar({ now }: { now: 1 | 2 | 3 | 4 }) {
  return (
    <ol className={s.steps} aria-label={`할 일 순서 — 지금 ${now}단계 ${STEPS[now - 1]}`} data-testid="stepbar">
      {STEPS.map((t, i) => (
        <li key={t} className={`${s.step}${i + 1 < now ? ` ${s.done}` : ""}${i + 1 === now ? ` ${s.now}` : ""}`} aria-current={i + 1 === now ? "step" : undefined}>
          <b><span className={s.stepNo}>{i + 1}</span> {t}</b>
        </li>
      ))}
    </ol>
  );
}

/** 질문 1개 · 답 1개 (답은 28px 굵게, <em> 은 강조색) */
export function OwnerHero({ q, children, sub, tone = "no" }: { q?: React.ReactNode; children: React.ReactNode; sub?: React.ReactNode; tone?: "no" | "ok" }) {
  return (
    <div className={s.hero} data-testid="owner-hero">
      {q && <p className={s.q}>{q}</p>}
      <p className={`${s.answer}${tone === "ok" ? ` ${s.ok}` : ""}`}>{children}</p>
      {sub && <p className={s.sub}>{sub}</p>}
    </div>
  );
}

export type Level = "no" | "ask" | "ok";
const WORD: Record<Level, string> = { no: "안 돼요", ask: "구청에 물어보세요", ok: "괜찮아요" };
/** 신호등 한 줄 — 색 + 아이콘 + 글자. no 는 then(「그럼 이렇게 하세요」)을 꼭 준다 */
export function Signal({ level, children, then }: { level: Level; children: React.ReactNode; then?: React.ReactNode }) {
  return (
    <li className={`${s.signal} ${s[level]}`} data-level={level} data-testid="signal">
      <Icon name={level} className={s.ico} />
      <span className={s.word}>{WORD[level]}</span>
      <span className={s.what}>{children}</span>
      {then && <span className={s.then}><b>그럼</b> {then}</span>}
    </li>
  );
}
export function Signals({ children }: { children: React.ReactNode }) {
  return <ul className={s.signals}>{children}</ul>;
}

/** 할 일 카드 — 큰 아이콘 1개 + 제목 한 줄 + (버튼들) */
export function TaskCard({ icon, title, children }: { icon: IconName; title: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className={s.card}>
      <Icon name={icon} className={s.ico} />
      <h3 className={s.cardTitle}>{title}</h3>
      {children && <div className={s.cardBody}>{children}</div>}
    </section>
  );
}

/** 구청 전화 — 큰 버튼 (tel:) */
export function CallButton({ num, label = "구청에 전화하기" }: { num: string; label?: string }) {
  return (
    <a className={`${s.btn} ${s.call}`} href={`tel:${num.replace(/[^0-9]/g, "")}`} data-testid="call">
      <Icon name="phone" />
      <span className={s.callTxt}><span>{label}</span><span className={s.callNum}>{num}</span></span>
    </a>
  );
}

/** 행동 하나 — 링크 또는 form POST 버튼 */
export type Action =
  | { label: React.ReactNode; href: string; icon?: IconName; download?: boolean }
  | { label: React.ReactNode; post: string; fields: Record<string, string>; icon?: IconName }
  | { label: React.ReactNode; print: true; icon?: IconName };

export function ActionButton({ a, primary = false }: { a: Action; primary?: boolean }) {
  const cls = `${s.btn}${primary ? ` ${s.primary}` : ""}`;
  const inner = <>{a.icon && <Icon name={a.icon} />}{a.label}</>;
  if ("href" in a) return a.download ? <a className={cls} href={a.href} download>{inner}</a> : <Link className={cls} href={a.href}>{inner}</Link>;
  if ("post" in a) {
    return (
      <form action={a.post} method="post">
        {Object.entries(a.fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <button className={cls} type="submit">{inner}</button>
      </form>
    );
  }
  return <PrintAction cls={cls}>{inner}</PrintAction>;
}
/** 화면 아래 고정 — 주 버튼 1개 + 보조(선택). sticky = 지도 확인서처럼 스크롤 상자 안 */
export function ActionBar({ primary, secondary, sticky = false }: { primary: Action; secondary?: Action; sticky?: boolean }) {
  return (
    <>
      {!sticky && <div className={s.barSpace} aria-hidden="true" />}
      <div className={`${s.bar}${sticky ? ` ${s.sticky}` : ""}`} data-testid="action-bar">
        <ActionButton a={primary} primary />
        {secondary && <ActionButton a={secondary} />}
      </div>
    </>
  );
}

/** 「더 보기 ▾」 큰 줄 버튼 접기 — 표·조문·계산·출처는 전부 이 안 */
export function More({ label = "더 보기", children, open, testId }: { label?: React.ReactNode; children: React.ReactNode; open?: boolean; testId?: string }) {
  return (
    <details className={s.more} open={open} data-testid={testId}>
      <summary>{label}</summary>
      <div className={s.moreBody}>{children}</div>
    </details>
  );
}

/** 생활어 먼저 + ? 안에 법률 용어 */
export function PlainTerm({ plain, legal }: { plain: React.ReactNode; legal: React.ReactNode }) {
  return (
    <span className={s.term}>
      {plain}
      <button type="button" className={s.termQ} aria-label="법률 용어 보기">?</button>
      <span className={s.termPop} role="tooltip">법률 용어: {legal}</span>
    </span>
  );
}

/** 맨 아래 안심 한 줄 */
export function OwnerFoot({ children = "참고용이에요. 최종 결정은 구청이 해요." }: { children?: React.ReactNode }) {
  return <p className={s.foot}>{children}</p>;
}

/** 넓이 — ㎡ 옆에 평 */
export function areaText(m2: number) {
  return `${Math.round(m2 * 10) / 10}㎡ · 약 ${Math.round(m2 / 3.3058)}평`;
}
