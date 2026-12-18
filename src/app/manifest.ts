import type { MetadataRoute } from "next";

// 홈 화면에 추가(PWA) — 설치형 앱처럼 주소창 없이 열린다. 오프라인 저장은 하지 않는다(데이터 기준일이 바뀌면 바로 반영되도록)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "야장 길잡이",
    short_name: "야장 길잡이",
    description: "가게 앞 바깥 자리(야장) — 조례상 시간·신고·땅 주인을 신고 전에 한 화면에서 확인",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f4f2ec",
    theme_color: "#f4f2ec",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
