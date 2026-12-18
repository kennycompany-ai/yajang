// 관리자 화면(/admin)·설정 저장 — 비밀번호 로그인. 비밀번호는 서버 환경변수 ADMIN_PASSWORD (레포에 없음).
// 로그인하면 비밀번호에서 만든 서명 쿠키(httpOnly·sameSite=strict, 12시간)를 준다. 비밀번호가 비어 있으면 관리자 기능은 닫힌다.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "yajang_admin";
export const ADMIN_MAX_AGE = 60 * 60 * 12;

const pw = () => process.env.ADMIN_PASSWORD ?? "";
export const adminConfigured = () => pw().length >= 8;

const sha = (s: string) => createHash("sha256").update(s).digest();
const token = () => createHmac("sha256", pw()).update("yajang-admin-v1").digest("hex");

function same(a: Buffer, b: Buffer) { return a.length === b.length && timingSafeEqual(a, b); }

/** 쿠키 값이 지금 비밀번호로 만든 서명과 같은가 */
export function isAdminCookie(v: string | undefined | null): boolean {
  if (!adminConfigured() || !v) return false;
  return same(Buffer.from(v), Buffer.from(token()));
}

/** 입력한 비밀번호가 맞으면 쿠키 값, 틀리면 null */
export function login(input: string): string | null {
  if (!adminConfigured()) return null;
  return same(sha(input), sha(pw())) ? token() : null;
}

/** 요청 헤더의 Cookie 에서 관리자 쿠키 꺼내기 */
export function cookieOf(h: Headers): string | undefined {
  const raw = h.get("cookie") ?? "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === ADMIN_COOKIE) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

/** 로그인 시도 제한 — 접속 주소별 1분에 5번 */
const tries = new Map<string, number[]>();
export function tooMany(h: Headers, now = Date.now()): boolean {
  const ip = h.get("cf-connecting-ip") ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const list = (tries.get(ip) ?? []).filter((t) => now - t < 60_000);
  list.push(now); tries.set(ip, list);
  return list.length > 5;
}

/** 같은 출처 확인 — Origin(없으면 Referer)의 호스트가 요청 Host 와 다르면 거부. 둘 다 없으면 허용(폼·도구 호환) */
export function sameOrigin(h: Headers): boolean {
  const src = h.get("origin") || h.get("referer");
  if (!src) return true;
  const host = h.get("x-forwarded-host") || h.get("host");
  try { return !!host && new URL(src).host === host; } catch { return false; }
}

/** https 로 들어온 요청인가 (Cloudflare·프록시 경유 포함) — 쿠키 Secure 판단 */
export function isHttps(h: Headers): boolean {
  return h.get("x-forwarded-proto") === "https" || (h.get("cf-visitor") ?? "").includes("https");
}

export function adminCookieHeader(value: string, h: Headers, maxAge = ADMIN_MAX_AGE): string {
  return `${ADMIN_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${isHttps(h) ? "; Secure" : ""}`;
}
