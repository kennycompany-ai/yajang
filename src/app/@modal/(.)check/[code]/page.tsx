// 구청 화면에서 서류 확인 → 화면을 바꾸지 않고 모달로 (직접 /check/{번호} 로 오면 전체 화면 그대로)
import ShopModal from "@/components/ShopModal";
import Page from "@/app/check/[code]/page";

export const dynamic = "force-dynamic";
export default async function Modal(props: Parameters<typeof Page>[0]) {
  return <ShopModal title="서류 확인" back><Page {...props} /></ShopModal>;
}
