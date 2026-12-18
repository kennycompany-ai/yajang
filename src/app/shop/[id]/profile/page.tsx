// 사장님 가게 정보 (T-169 · T-159 §10) — 영업 요일·시간·바깥 자리·메뉴. 브라우저에만 저장, 서버로 보내지 않음.
// 「야장 해요」 답 다음 화면(?from=ask: 이미 적었으면 바로 할 일로) · 할 일 화면의 「가게 정보 고치기」.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OwnerFoot, OwnerHero, OwnerPage, StepBar } from "@/components/owner";
import { getShopAny } from "@/lib/shops";
import ProfileForm from "./ProfileForm";
import s from "./profile.module.css";

export const metadata: Metadata = { title: "가게 정보 — 야장 길잡이", robots: { index: false } };

export default async function ProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; ans?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const shop = await getShopAny(decodeURIComponent(id));
  if (!shop) notFound();
  const base = `/shop/${encodeURIComponent(shop.id)}`;
  return (
    <main className={`wrap ${s.page}`}>
      <OwnerPage>
        <p className={s.back}><Link href={`${base}/report`}>← 할 일 화면</Link></p>
        <StepBar now={3} />
        <OwnerHero q={shop.name} tone="ok" sub="고르기만 하면 돼요. 1분이면 끝나요.">가게 정보를 <em>알려 주세요</em></OwnerHero>
        <ProfileForm shopId={shop.id} next={`${base}/report`} skipIfSaved={sp.from === "ask"}
          ans={sp.ans === "yes_filed" || sp.ans === "yes_unfiled" ? sp.ans : undefined} />
        <OwnerFoot />
      </OwnerPage>
    </main>
  );
}
