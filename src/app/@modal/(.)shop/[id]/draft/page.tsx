// 지도에서 열면 전체 화면 모달 (T-188) — 내용은 진짜 페이지 그대로
import ShopModal from "@/components/ShopModal";
import { getShopAny } from "@/lib/shops";
import Page from "@/app/shop/[id]/draft/page";

export const dynamic = "force-dynamic";
export default async function Modal(props: Parameters<typeof Page>[0]) {
  const { id } = await props.params;
  const s = await getShopAny(decodeURIComponent(id));
  return <ShopModal title={s ? `${s.name} · 신청서 초안` : undefined}><Page {...props} /></ShopModal>;
}
