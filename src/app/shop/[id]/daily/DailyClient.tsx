"use client";
// 상세 보고서의 브라우저 기록 칸 — 영업일/쉬는 날 · ⑤ 내 가게 체크 · PDF 받기(브라우저 인쇄, 파일 이름 = 문서 제목)
import Link from "next/link";
import { ownerStyles as o, Icon } from "@/components/owner";
import { kindOf } from "@/lib/owner-store";
import { DAYS, hasGrill } from "@/lib/profile";
import { useShop } from "@/lib/use-owner-store";
import s from "./daily.module.css";

export function DailyDay({ shopId, date }: { shopId: string; date: string }) {
  const { rec, ready } = useShop(shopId);
  if (!ready) return <span>—</span>;
  const days = rec?.info?.openDays ?? [];
  if (!days.length) return <span>영업 요일 미입력</span>;
  const d = DAYS[(new Date(`${date}T12:00:00+09:00`).getUTCDay() + 6) % 7];
  return <span data-testid="open-day">{days.includes(d) ? "영업하는 날" : "쉬는 날"}</span>;
}

export function DailyMine({ shopId, base }: { shopId: string; base: string }) {
  const { rec, ready } = useShop(shopId);
  if (!ready) return <p className={s.small}>불러오는 중…</p>;
  const k = kindOf(rec);
  const grill = hasGrill(rec?.info ?? null);
  // 할 일 3가지 — 야장 할지 고르기 · 바깥 신고 · 가게 정보
  const rows: { done: boolean; text: string; href?: string; go?: string }[] = [
    !k
      ? { done: false, text: "야장 할지 아직 안 골랐어요", href: base, go: "가게 화면" }
      : { done: true, text: k === "no" ? "야장 안 하기로 했어요" : "야장 하기로 했어요" },
    k === "yes_filed"
      ? { done: true, text: "바깥 신고 했어요 (사장님 답)" }
      : k === "yes_unfiled"
        ? { done: false, text: "바깥 신고 아직 — 길에 테이블 놓는 허가 · 가게 넓이 바뀐 신고", href: `${base}/apply?step=3`, go: "신청 이어 하기" }
        : { done: k === "no", text: k === "no" ? "바깥 신고 필요 없음" : "바깥 신고는 야장을 고른 뒤에", href: k === "no" ? undefined : base, go: "가게 화면" },
    rec?.info
      ? { done: true, text: "가게 정보(영업 요일·메뉴) 알려 줬어요" }
      : { done: false, text: "가게 정보(영업 요일·메뉴)가 비어 있어요", href: `${base}/profile`, go: "가게 정보 알려 주기" },
  ];
  const n = rows.filter((r) => r.done).length;
  const C = 2 * Math.PI * 26;
  return (
    <div className={s.mine} data-testid="daily-mine">
      {grill && (
        <p className={s.warn} data-mark="no"><Icon name="fire" /><span><b>가게 밖에서는 음식을 굽거나 조리할 수 없어요</b> 가게 안에서 만들어 내가세요</span></p>
      )}
      <div className={s.mineRow}>
        <svg viewBox="0 0 64 64" className={s.ring} role="img" aria-label={`할 일 ${rows.length}개 중 ${n}개 끝`}>
          <circle cx="32" cy="32" r="26" className={s.ringBg} />
          <circle cx="32" cy="32" r="26" className={`${s.ringFg} ${s.ringAnim}`} strokeDasharray={`${(C * n) / rows.length} ${C}`} transform="rotate(-90 32 32)" />
          <text x="32" y="37" textAnchor="middle" className={s.ringT}>{n}/{rows.length}</text>
        </svg>
        <ul className={s.checks}>
          {rows.map((r, i) => (
            <li key={i} data-mark={r.done ? "ok" : "ask"}>
              <Icon name={r.done ? "ok" : "ask"} />
              <span>{r.text}{r.href && !r.done && <> · <Link href={r.href} className="noprint">{r.go} →</Link></>}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** PDF 받기 — 본문 맨 끝 흐름 안(고정 아님)이라 본문을 가리지 않는다 */
export function PdfButton({ file }: { file: string }) {
  function print() {
    const t = document.title;
    document.title = file; // 저장 창의 파일 이름
    window.print();
    setTimeout(() => { document.title = t; }, 1000);
  }
  return (
    <div className={`${s.pdf} noprint`} data-testid="action-bar">
      <button type="button" className={`${o.btn} ${o.primary}`} onClick={print}><Icon name="print" />PDF 받기</button>
    </div>
  );
}
