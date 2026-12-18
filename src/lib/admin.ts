// 관리자 화면(/admin)·설정 저장 API 는 VPN(내부망)에서만 연다.
// 1) 공개 도메인은 Cloudflare 터널을 거치고, Cloudflare 는 모든 요청에 cf-connecting-ip·cf-ray·cdn-loop 를 붙인다
//    (방문자가 지울 수 없음). 이 헤더가 있으면 공개 경로 → 관리자 기능을 숨긴다(404).
// 2) 운영(production)에서는 접속 주소(Host)가 VPN(CGNAT) 대역 IP — 첫 자리 100, 둘째 자리 64~127 — 또는 서버 자신(localhost)일 때만 연다
//    — 사무실 LAN·공인 IP 로 포트에 직접 붙는 경우까지 막는다. 개발 서버(next dev)는 망 자체가 VPN 전용이라 2) 생략.

/** 공개 도메인(Cloudflare 경유) 요청인가 */
export function isPublicRequest(h: Headers): boolean {
  return h.has("cf-connecting-ip") || h.has("cf-ray") || h.has("cdn-loop");
}

/** Host 헤더의 이름 부분이 VPN 대역 IPv4 또는 루프백인가 */
export function isVpnOrLocalHost(host: string | null): boolean {
  if (!host) return false;
  const name = host.startsWith("[") ? host.slice(0, host.indexOf("]") + 1) : host.split(":")[0];
  if (name === "localhost" || name === "[::1]") return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(name);
  if (!m) return false;
  const [a, b, c, d] = m.slice(1).map(Number);
  if ([a, b, c, d].some((x) => x > 255)) return false;
  if (a === 127) return true;
  return a === 100 && b >= 64 && b <= 127; // CGNAT 대역 = VPN(tailscale) 주소
}

/** 관리자 기능을 열어도 되는 요청인가 */
export function isAdminRequest(h: Headers, env: string | undefined = process.env.NODE_ENV): boolean {
  if (isPublicRequest(h)) return false;
  if (env !== "production") return true;
  return isVpnOrLocalHost(h.get("host"));
}
