"use client";
// 상세 보고서의 브라우저 기록 칸 — 영업일/쉬는 날 · 오늘 지킬 것 · PDF 받기(브라우저 인쇄, 파일 이름 = 문서 제목)
import { ownerStyles as o, Icon } from "@/components/owner";
import { DAYS, hasGrill } from "@/lib/profile";
import { useShop } from "@/lib/use-owner-store";
import s from "./daily.module.css";

export function DailyDay({ shopId, date }: { shopId: string; date: string }) {
  const { rec, ready } = useShop(shopId);
  if (!ready) return <span>—</span>;
  const days = rec?.info?.openDays ?? [];
  const d = DAYS[(new Date(`${date}T12:00:00+09:00`).getUTCDay() + 6) % 7];
  // 영업 요일을 안 알려 줬으면 오늘 영업한다고 보고 쓴다 (T-206 — 입력 유도 문구 없음)
  if (!days.length) { const [, m, dd] = date.split("-").map(Number); return <span>오늘({m}월 {dd}일 {d}) 영업 기준</span>; }
  return <span data-testid="open-day">{days.includes(d) ? "영업하는 날" : "쉬는 날"}</span>;
}

/** 오늘 지킬 것 — 메뉴에 구이가 있으면 바깥 조리 금지 한 줄만. 입력 유도 체크 칸은 두지 않는다 (T-206) */
export function DailyMine({ shopId }: { shopId: string; base?: string }) {
  const { rec, ready } = useShop(shopId);
  if (!ready || !hasGrill(rec?.info ?? null)) return null;
  return (
    <section className={s.panel} data-sec="mine" data-testid="daily-mine">
      <h2 className={s.h2}>오늘 지킬 것</h2>
      <p className={s.warn} data-mark="no"><Icon name="fire" /><span><b>가게 밖에서는 음식을 굽거나 조리할 수 없어요</b> 가게 안에서 만들어 내가세요</span></p>
    </section>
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
