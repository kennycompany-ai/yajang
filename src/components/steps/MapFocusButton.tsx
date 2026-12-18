"use client";
// 「지도에서 내 바깥 구역 보기」 (Kenny 지시) — 신청에서 정한 구역이 메인 지도에 그려진 것을 바로 보여 준다.
// 모달로 열려 있으면 뒤의 지도로 닫고 그 가게로 이동·선택, 전체 화면이면 지도를 그 자리에서 열게 해 둔다.
import { useRouter } from "next/navigation";
import { ensureYajang } from "@/lib/owner-store";
import { readModalBase } from "@/components/ModalBase";

export default function MapFocusButton({ shopId, lon, lat, label = "지도에서 내 바깥 구역 보기" }: { shopId: string; lon: number; lat: number; label?: string }) {
  const router = useRouter();
  function go() {
    ensureYajang(shopId); // 꺼져 있으면 지도에 구역이 안 보인다
    try {
      sessionStorage.setItem("yj.cam", JSON.stringify({ c: [lon, lat], z: 18.6 }));
      sessionStorage.setItem("yj.focus", shopId);
    } catch { /* 막힘 */ }
    // 모달 안이면 모달의 닫기(지도로)를 그대로 쓴다 — 지도는 뒤에 살아 있어 바로 이동·선택된다
    const close = document.querySelector<HTMLButtonElement>('[data-testid="modal-close"]');
    // 모달 닫기는 모달을 연 화면으로 간다(6da6695) — 지도(/)에서 연 경우만 닫기를 쓰고, 그 밖(/mine·/check 등)은 지도로 직접 간다
    if (close && readModalBase() === "/") close.click(); else router.push("/", { scroll: false });
    setTimeout(() => window.dispatchEvent(new CustomEvent("yj-focus", { detail: { id: shopId, lon, lat } })), 350);
  }
  return <button type="button" className="s3-btn map" onClick={go} data-testid="map-focus">{label}</button>;
}
