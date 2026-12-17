import BigMap from "@/components/BigMap";
import { shops } from "@/lib/shops";

export const metadata = { title: "지도 — 야장 길잡이" };

export default function MapPage() {
  // 근거 조문 상세 페이지(/shop/[id])가 있는 가게 — 남현동 시연 데이터
  return <BigMap detailIds={shops.map((s) => s.id)} center={[37.4759, 126.9785]} />;
}
