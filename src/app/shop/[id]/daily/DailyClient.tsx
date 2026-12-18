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
  const rows: { mark: "no" | "ask" | "ok"; text: string; href?: string; go?: string }[] = [];
  if (hasGrill(rec?.info ?? null)) rows.push({ mark: "no", text: "메뉴에 구이 — 바깥에서 굽기는 안 돼요, 안에서 구워 내가세요" });
  if (k === "yes_filed") rows.push({ mark: "ok", text: "바깥 신고 했어요 (사장님 답)" });
  else if (k === "yes_unfiled") rows.push({ mark: "ask", text: "바깥 신고 아직 — 길에 테이블 놓는 허가 · 가게 넓이 바뀐 신고", href: `${base}/report`, go: "할 일 보기" });
  else rows.push({ mark: "ask", text: "야장 할지 아직 안 골랐어요", href: base, go: "가게 화면" });
  if (!rec?.info) rows.push({ mark: "ask", text: "가게 정보(영업 요일·메뉴)가 비어 있어요", href: `${base}/profile`, go: "가게 정보 알려 주기" });
  return (
    <ul className={s.checks} data-testid="daily-mine">
      {rows.map((r, i) => (
        <li key={i} data-mark={r.mark}>
          <Icon name={r.mark} />
          <span>{r.text}{r.href && <> · <Link href={r.href} className="noprint">{r.go} →</Link></>}</span>
        </li>
      ))}
    </ul>
  );
}

export function PdfButton({ file }: { file: string }) {
  function print() {
    const t = document.title;
    document.title = file; // 저장 창의 파일 이름
    window.print();
    setTimeout(() => { document.title = t; }, 1000);
  }
  return (
    <>
      <div className={o.barSpace} aria-hidden="true" />
      <div className={o.bar} data-testid="action-bar">
        <button type="button" className={`${o.btn} ${o.primary}`} onClick={print}><Icon name="print" />PDF 받기</button>
      </div>
    </>
  );
}
