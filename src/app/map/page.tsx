import { redirect } from "next/navigation";

// 지도는 메인(/)으로 옮김
export default function MapPage() {
  redirect("/");
}
