// 골목 레이더 — 실시간 화면 (T-192). 사장님이 가게 앞에 휴대폰·태블릿을 세워 두고 영업하면서 보는 화면.
// 서버가 첫 값을 그려 보내고(SSR), 화면이 5분마다 /api/live/{id} 로 새 값을 받는다. 흐름 선은 이 브라우저가 받은 값만 쌓아 그린다(서버 저장 없음).
// 예측(오늘 밤 날씨 예보·12시간 인구 예측·상권 시간대)은 「오늘 밤 예측 리포트」(/shop/{id}/daily, PDF) 쪽.
// 쓰지 않는 것: 매출·손님 수 예측 숫자, 가격, 광고 문구.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { liveOf } from "@/lib/live";
import { alertOf } from "@/lib/report";
import { getShopAny } from "@/lib/shops";
import LiveBoard from "./LiveBoard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "골목 레이더 — 야장 길잡이", robots: { index: false } };

export default async function LivePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const shop = await getShopAny(decodeURIComponent(id));
  if (!shop) notFound();
  const al = alertOf(shop);
  const rule = al ? "limit" : shop.st === "free" || shop.seoulSt === "none" ? "free" : "ask";
  const first = await liveOf(shop.lat, shop.lon);
  return (
    <main className="wrap">
      <LiveBoard shopId={shop.id} name={shop.name} gu={shop.gu ?? null} rule={rule} stop={al?.stop ?? null} alert={al?.alert ?? null} first={first} />
    </main>
  );
}
