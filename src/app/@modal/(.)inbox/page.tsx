// 지도에서 열면 전체 화면 모달 (T-189) — 내용은 진짜 페이지 그대로
import ShopModal from "@/components/ShopModal";
import Page from "@/app/inbox/page";

export default function Modal() {
  return <ShopModal title="알림함"><Page /></ShopModal>;
}
