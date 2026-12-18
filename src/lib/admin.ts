// 관리자 화면(/admin)·설정 저장 API 는 VPN(내부망)에서만 연다.
// 공개 도메인은 Cloudflare 터널을 거치고, Cloudflare 는 모든 요청에 cf-connecting-ip·cf-ray 를 붙인다
// (방문자가 지우거나 바꿀 수 없음). 이 헤더가 있으면 공개 경로로 온 요청 → 관리자 기능을 숨긴다(404).
// 헤더가 없으면 터널을 거치지 않은 내부 직접 접속(VPN·서버 안)이다.
export function isPublicRequest(h: Headers): boolean {
  return h.has("cf-connecting-ip") || h.has("cf-ray") || h.has("cdn-loop");
}
