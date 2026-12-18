// 알림함 (T-189) — 이 브라우저에 쌓인 데일리 브리핑·정리 알림. 무료. 데일리 카드의 「상세 보고서」는 유료 구독 화면(MVP 는 결제 없이 열림).
import type { Metadata } from "next";
import { OwnerFoot, OwnerHero, OwnerPage } from "@/components/owner";
import InboxList from "./InboxList";
import s from "./inbox.module.css";

export const metadata: Metadata = { title: "알림함 — 야장 길잡이", robots: { index: false } };

export default function InboxPage() {
  return (
    <main className={`wrap ${s.page}`}>
      <OwnerPage>
        <OwnerHero tone="ok" sub="영업하는 날 하루 한 번 「오늘의 가게 브리핑」과 정리 알림이 여기에 쌓여요.">알림함</OwnerHero>
        <InboxList />
        <OwnerFoot />
      </OwnerPage>
    </main>
  );
}
