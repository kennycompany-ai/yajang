// 내 가게 (T-175) — 이 브라우저에서 사장님으로 등록한 가게 목록. 가게별 상태·다음 알림·이어 하기, 가게 추가.
// 서버는 가게 이름·금지 시각 표(남현동)만 넘기고, 어떤 가게가 「내 가게」인지는 브라우저 기록(owner-store)으로만 안다.
import type { Metadata } from "next";
import { OwnerFoot, OwnerHero, OwnerPage } from "@/components/owner";
import { alertOf } from "@/lib/report";
import { shops } from "@/lib/shops";
import MineList, { type Brief } from "./MineList";
import s from "./mine.module.css";

export const metadata: Metadata = { title: "내 가게 — 야장 길잡이", robots: { index: false } };

export default function MinePage() {
  const briefs: Record<string, Brief> = {};
  for (const x of shops) {
    const a = alertOf(x);
    briefs[x.id] = a ? [x.name, a.alert, a.stop] : [x.name];
  }
  return (
    <main className={`wrap ${s.page}`}>
      <OwnerPage>
        <OwnerHero tone="ok" sub="이 휴대폰(브라우저)에 저장된 가게예요. 가게마다 영업하는 날에 맞춰 알려 드려요.">내 가게</OwnerHero>
        <MineList briefs={briefs} />
        <OwnerFoot />
      </OwnerPage>
    </main>
  );
}
