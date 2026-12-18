// 지도에서 열면 전체 화면 모달 — 야장 신청 5단계 (T-199)
import ShopModal from "@/components/ShopModal";
import { getShopAny } from "@/lib/shops";
import Page from "@/app/shop/[id]/apply/page";

export const dynamic = "force-dynamic";
export default async function Modal(props: Parameters<typeof Page>[0]) {
  const { id } = await props.params;
  const s = await getShopAny(decodeURIComponent(id));
  return <ShopModal title={s ? `${s.name} · 야장 신청` : undefined}><Page {...props} /></ShopModal>;
}
