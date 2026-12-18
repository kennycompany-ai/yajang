// 지도·알림함에서 열면 전체 화면 모달 (T-192) — 내용은 진짜 페이지 그대로
import ShopModal from "@/components/ShopModal";
import { getShopAny } from "@/lib/shops";
import Page from "@/app/shop/[id]/live/page";

export const dynamic = "force-dynamic";
export default async function Modal(props: Parameters<typeof Page>[0]) {
  const { id } = await props.params;
  const s = await getShopAny(decodeURIComponent(id));
  return <ShopModal title={s ? `${s.name} · 골목 레이더` : undefined}><Page {...props} /></ShopModal>;
}
