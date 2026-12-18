"use client";
// 야장 신청 5단계 틀 (T-199) — 맨 위 단계 표시(지금·✓) · 「이 단계에서 할 일」 · 「이미 신고했어요」 토글 · 내 서류 · 아래 고정 이전/다음.
// 진행 상태는 이 브라우저에만(owner-store filed + apply-store). 서버 그림은 「처음 온 사람」 상태.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, ownerStyles as o } from "@/components/owner";
import { answer, setAlarm } from "@/lib/owner-store";
import { setOwnReady, setStepDone, type StepKey } from "@/lib/apply-store";
import { askPermission, type Perm } from "@/lib/notify";
import { useDocs, useShop } from "@/lib/use-owner-store";
import { useApply } from "@/lib/use-apply";
import { GateCard } from "@/components/ChecklistGate";
import s from "./apply.module.css";

export type StepMeta = { n: number; short: string; title: string; todo: string };

/** 단계별 완료 — ① 은 다음 단계로 넘어가면, ②~④ 는 「했어요」·결과물·「이미 신고했어요」 */
function useDone(shopId: string) {
  const { rec, ready } = useShop(shopId);
  const ap = useApply(shopId);
  const docs = useDocs();
  const filed = rec?.yajang === "yes" && rec.filed === true;
  const hasCode = docs.some((d) => d.shopId === shopId);
  const has = (k: string) => ap.files.some((f) => f.k === k);
  return {
    ready, saved: !!rec, filed, ap, docs: docs.filter((d) => d.shopId === shopId), alarmOn: !!rec?.alarmOn,
    plan: filed || !!ap.done.plan || has("plan"),
    road: filed || !!ap.done.road,
    report: filed || !!ap.done.report || hasCode,
  };
}

export default function ApplyFrame({
  shopId, name, base, step, steps, explicit, docsCard, children,
}: { shopId: string; name: string; base: string; step: number; steps: StepMeta[]; explicit: boolean; docsCard: ReactNode; children: ReactNode }) {
  const router = useRouter();
  const top = useRef<HTMLDivElement>(null);
  const d = useDone(shopId);
  const url = (n: number) => `${base}/apply?step=${n}`;

  // 전체 화면(모달 밖)에서 /shop/... 로 옮기면 @modal 가로채기 경로가 같은 화면을 모달로 한 겹 더 띄워
  // 아래 버튼이 모달 배경에 가려 안 눌린다 (T-211) → 모달 밖이면 일반 이동으로 연다.
  const inModal = () => !!top.current?.closest(".sm-body");
  // 모달 안 단계 이동은 기록을 쌓지 않는다(replace) — 뒤로가기·× 닫기·「← 가게 화면」이 모두 한 번에 지도로 (Kenny 지시)
  const [modal, setModal] = useState(false);
  useEffect(() => { setModal(inModal()); }, []);
  const toShop = (label: string, testid?: string) => modal
    ? <button type="button" className={o.btn} onClick={() => router.back()} data-testid={testid}>{label}</button>
    : <Link className={o.btn} href={base} scroll={false} data-testid={testid}>{label}</Link>;
  const go = (href: string, replace = false) => {
    if (inModal()) { if (replace) router.replace(href, { scroll: false }); else router.push(href, { scroll: false }); return; }
    if (replace) window.location.replace(href); else window.location.assign(href);
  };
  function onClickCapture(e: React.MouseEvent<HTMLDivElement>) {
    if (inModal() || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as HTMLElement).closest("a");
    if (!a || a.target || a.hasAttribute("download")) return;
    const href = a.getAttribute("href") ?? "";
    if (!href.startsWith("/shop/")) return;
    e.preventDefault(); e.stopPropagation();
    window.location.assign(href);
  }

  // ?step 없이 들어왔고 이미 신고한 가게면 ⑤ 로
  useEffect(() => {
    if (d.ready && !explicit && d.filed && step === 1) go(url(5), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.ready, d.filed, explicit, step]);
  // 단계가 바뀌면 맨 위로 (모달 안 스크롤 칸 포함)
  useEffect(() => {
    const box = top.current?.closest(".sm-body");
    if (box) box.scrollTo({ top: 0 });
    else window.scrollTo({ top: 0 });
  }, [step]);

  const doneOf = (n: number) => (n === 1 ? step > 1 || d.filed : n === 2 ? d.plan : n === 3 ? d.road : n === 4 ? d.report : false);
  const cur = steps[step - 1];
  const prev = step > 1 ? url(step - 1) : base;
  const next = step < steps.length ? url(step + 1) : `${base}/live`;

  function toggleFiled(on: boolean) {
    answer(shopId, on ? "yes_filed" : "yes_unfiled");
    if (on) go(url(5));
  }

  // 내 가게 인증 전이면 체크리스트 대신 안내 카드 (T-218) — 인증을 누르면 그 자리에서 열린다
  if (d.ready && !d.saved) {
    return (
      <div className={s.frame} ref={top} onClickCapture={onClickCapture} data-testid="apply" data-step={step} data-store="locked">
        <header className={s.head}>
          <h2 className={s.title}>야장 신청 체크리스트</h2>
        </header>
        <GateCard shopId={shopId} name={name} />
        <div className={o.barSpace} aria-hidden="true" />
        <nav className={`${o.bar} ${s.nav}`}>
          {toShop("← 가게 화면")}
        </nav>
      </div>
    );
  }

  return (
    <div className={s.frame} ref={top} onClickCapture={onClickCapture} data-testid="apply" data-step={step} data-store={d.ready ? "ready" : "ssr"}>
      <ol className={s.bar} aria-label="야장 신청 단계" data-testid="apply-steps">
        {steps.map((m) => {
          const done = doneOf(m.n);
          const now = m.n === step;
          return (
            <li key={m.n} className={`${s.st} ${now ? s.now : ""} ${done ? s.done : ""}`} data-step={m.n} data-done={done ? "1" : undefined}>
              <Link href={url(m.n)} scroll={false} replace={modal} aria-current={now ? "step" : undefined}>
                <span className={s.no}>{done && !now ? "✓" : m.n}</span>
                <span className={s.lbl}>{m.short}</span>
              </Link>
            </li>
          );
        })}
      </ol>

      <header className={s.head}>
        <p className={s.kicker}>{step}단계 / {steps.length}</p>
        <h2 className={s.title} data-testid="apply-title">{cur.title}</h2>
        <p className={s.todo} data-testid="apply-todo"><b>이 단계에서 할 일</b> {cur.todo}</p>
      </header>

      {step >= 2 && step <= 4 && (
        <label className={`${s.filed} ${d.filed ? s.filedOn : ""}`} data-testid="filed-toggle">
          <input type="checkbox" checked={d.filed} onChange={(e) => toggleFiled(e.target.checked)} />
          <span><b>구청 신고를 마쳤어요</b> — 켜면 신고 완료(지도 초록 네모)로 바뀌고 ⑤ 지킬 것으로 가요</span>
        </label>
      )}

      <div className={s.body}>{children}</div>

      <details className={s.mine} data-testid="my-docs">
        <summary>내 서류 <span className={s.mineN}>{countReady(d)}</span></summary>
        {docsCard}
        {(d.ap.files.length > 0 || d.docs.length > 0) && (
          <ul className={s.made} data-testid="my-files">
            {d.ap.files.map((f) => <li key={f.k}><a href={f.href} target="_blank" rel="noreferrer">{f.label}</a></li>)}
            {d.docs.map((x) => <li key={x.code}>문서확인번호 {x.code}</li>)}
          </ul>
        )}
      </details>

      <div className={o.barSpace} aria-hidden="true" />
      <nav className={`${o.bar} ${s.nav}`} data-testid="apply-nav">
        {step > 1 ? <Link className={o.btn} href={prev} scroll={false} replace={modal} data-testid="apply-prev">← 이전</Link> : toShop("← 가게 화면", "apply-prev")}
        <Link className={`${o.btn} ${o.primary}`} href={next} scroll={false} replace={modal && step < steps.length} data-testid="apply-next">
          {step < steps.length ? <>다음 단계 →</> : <><Icon name="clock" />골목 레이더 열기</>}
        </Link>
      </nav>
    </div>
  );
}

function countReady(d: ReturnType<typeof useDone>) {
  const made = 1 + (d.plan ? 1 : 0) + (d.road ? 1 : 0) + (d.report ? 1 : 0);
  return `만들어 드림 ${made}/4`;
}

/** 「했어요」 큰 체크 — 단계 완료를 이 브라우저에 저장 */
export function DoneCheck({ shopId, k, label = "했어요" }: { shopId: string; k: StepKey; label?: string }) {
  const ap = useApply(shopId);
  const on = !!ap.done[k];
  return (
    <button type="button" className={`${s.check} ${on ? s.checkOn : ""}`} aria-pressed={on} data-testid={`done-${k}`}
      onClick={() => setStepDone(shopId, k, !on)}>
      <span className={s.box} aria-hidden="true">{on ? "✓" : ""}</span>{on ? `${label} ✓` : label}
    </button>
  );
}

/** 서류 목록 한 줄의 준비 표시 — A(만들어 드림)는 단계 결과로, B(직접 준비)는 사장님이 누른다 */
export function DocMark({ shopId, k, own }: { shopId: string; k: string; own?: boolean }) {
  const d = useDone(shopId);
  if (own) {
    const on = !!d.ap.own[k];
    return (
      <button type="button" className={`${s.mark} ${on ? s.markOn : ""}`} aria-pressed={on} data-testid={`own-${k}`}
        onClick={() => setOwnReady(shopId, k, !on)}>{on ? "✓ 준비" : "준비 전"}</button>
    );
  }
  const on = k === "check" ? true : k === "plan" ? d.plan : k === "road24" ? d.road || d.ap.files.some((f) => f.k === "road24") : k === "draft41" ? d.report || d.ap.files.some((f) => f.k === "draft") : false;
  return <span className={`${s.mark} ${on ? s.markOn : ""}`} data-ready={on ? "1" : undefined}>{on ? "✓ 있음" : "준비할 것"}</span>;
}

/** ⑤ 알림 켜기 */
export function AlarmOn({ shopId, label }: { shopId: string; label: string }) {
  const { rec } = useShop(shopId);
  const [perm, setPerm] = useState<Perm | null>(null);
  const on = !!rec?.alarmOn;
  return (
    <>
      <button type="button" className={`${o.btn} ${on ? "" : o.primary}`} data-testid="alarm-on" disabled={on}
        onClick={async () => { setPerm(await askPermission()); setAlarm(shopId, true); }}>
        <Icon name="clock" />{on ? "알림이 켜졌어요 ✓" : label}
      </button>
      {!on && <p className={s.hint}>버튼을 누르면 「알림 허용」 창이 떠요. 「허용」을 눌러 주세요.</p>}
      {on && (perm === "denied" || perm === "unsupported") && <p className={s.hint}>휴대폰 알림이 꺼져 있어서 화면을 열어 둘 때만 알려 드려요.</p>}
    </>
  );
}
