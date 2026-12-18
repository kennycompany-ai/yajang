// S-04 리뷰 반영 — 설정 저장(POST /api/settings) 입력 검증·같은 출처 확인 (REQ-C05 연관)
import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "yajang-s04-"));
const FILE = path.join(dir, "settings.json");
process.env.SETTINGS_FILE = FILE; // settings.ts 가 모듈을 읽을 때 정한다 → import 전에

type Mod = typeof import("@/lib/settings");
type Route = typeof import("@/app/api/settings/route");
let s: Mod;
let route: Route;
beforeAll(async () => {
  s = await import("@/lib/settings");
  route = await import("@/app/api/settings/route");
});
beforeEach(() => { if (existsSync(FILE)) rmSync(FILE); });

const BAD = ["__proto__", "toString", "constructor", "hasOwnProperty"];

function post(basemap: string, headers: Record<string, string> = {}) {
  const body = new URLSearchParams({ basemap });
  return route.POST(new Request("http://localhost:3000/api/settings", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", host: "yajang.example.com", ...headers },
    body,
  }));
}

describe("S-04 설정 저장 검증", () => {
  it("REQ-C05 객체 기본 속성 이름(__proto__·toString·constructor)은 바탕지도 값이 아니다", () => {
    for (const v of BAD) expect(s.isBasemap(v), v).toBe(false);
    for (const v of ["vworld", "satellite", "own"]) expect(s.isBasemap(v), v).toBe(true);
  });

  it("REQ-C05 POST 에 그런 값이 오면 저장하지 않고 ?err=1 로 303", async () => {
    for (const v of BAD) {
      const r = await post(v);
      expect(r.status, v).toBe(303);
      expect(r.headers.get("location"), v).toBe("/admin?err=1");
      expect(existsSync(FILE), v).toBe(false);
    }
  });

  it("REQ-C05 파일에 이상한 값이 들어 있어도 읽을 때 기본값으로 떨어진다", async () => {
    for (const v of BAD) {
      writeFileSync(FILE, JSON.stringify({ basemap: v }));
      expect((await s.getSettings()).basemap, v).toBe("vworld");
    }
  });

  it("REQ-C05 다른 출처(Origin)에서 온 POST 는 403 이고 저장하지 않는다", async () => {
    const r = await post("own", { origin: "https://evil.example" });
    expect(r.status).toBe(403);
    expect(existsSync(FILE)).toBe(false);
  });

  it("REQ-C05 Origin 이 없고 Referer 가 다른 출처면 403, 저장 안 함", async () => {
    const r = await post("own", { referer: "https://evil.example/page" });
    expect(r.status).toBe(403);
    expect(existsSync(FILE)).toBe(false);
  });

  it("REQ-C05 같은 출처(Origin·Referer) 또는 둘 다 없으면 저장하고 ?saved=1 로 303", async () => {
    const cases: Record<string, string>[] = [{ origin: "https://yajang.example.com" }, { referer: "https://yajang.example.com/admin" }, {}];
    for (const h of cases) {
      if (existsSync(FILE)) rmSync(FILE);
      const r = await post("own", h);
      expect(r.status, JSON.stringify(h)).toBe(303);
      expect(r.headers.get("location")).toBe("/admin?saved=1");
      expect(JSON.parse(readFileSync(FILE, "utf-8")).basemap).toBe("own");
    }
  });

  it("REQ-C06 공개 도메인(Cloudflare 경유 — cf-connecting-ip·cf-ray)으로 온 POST 는 404 이고 저장하지 않는다", async () => {
    const hs: Record<string, string>[] = [{ "cf-connecting-ip": "203.0.113.5" }, { "cf-ray": "8a1b2c3d4e5f-ICN" }, { "cf-connecting-ip": "203.0.113.5", origin: "https://yajang.example.com" }];
    for (const h of hs) {
      if (existsSync(FILE)) rmSync(FILE);
      const r = await post("own", h);
      expect(r.status, JSON.stringify(h)).toBe(404);
      expect(existsSync(FILE), JSON.stringify(h)).toBe(false);
    }
  });
});

describe("S-05 관리자 판정", () => {
  it("REQ-C06 isPublicRequest — Cloudflare 헤더가 하나라도 있으면 공개, 없으면 내부 직접 접속", async () => {
    const { isPublicRequest } = await import("@/lib/admin");
    expect(isPublicRequest(new Headers({ "cf-connecting-ip": "1.2.3.4" }))).toBe(true);
    expect(isPublicRequest(new Headers({ "cf-ray": "x" }))).toBe(true);
    expect(isPublicRequest(new Headers({ "cdn-loop": "cloudflare" }))).toBe(true);
    expect(isPublicRequest(new Headers({ host: "yajang.example.com", "x-forwarded-for": "10.0.0.1" }))).toBe(false);
    expect(isPublicRequest(new Headers())).toBe(false);
  });

  it("REQ-C06 운영(production)에서는 Host 가 VPN 대역 IP·루프백일 때만 관리자, LAN·공인 IP·도메인은 거부", async () => {
    const { isAdminRequest, isVpnOrLocalHost } = await import("@/lib/admin");
    const vpn = ["100" + ".64.0.1", "100" + ".127.255.254:3018", "127.0.0.1:3000", "localhost:3000", "[::1]:3000"];
    const no = ["192.168.0.10:3018", "10.0.0.5:3018", "203.0.113.5:3018", "100" + ".63.0.1", "100" + ".128.0.1", "yajang.example.com", "", "300.64.0.1"];
    for (const h of vpn) expect(isVpnOrLocalHost(h), h).toBe(true);
    for (const h of no) expect(isVpnOrLocalHost(h), h).toBe(false);
    expect(isAdminRequest(new Headers({ host: "192.168.0.10:3018" }), "production")).toBe(false);
    expect(isAdminRequest(new Headers({ host: "100" + ".70.1.2:3018" }), "production")).toBe(true);
    expect(isAdminRequest(new Headers({ host: "100" + ".70.1.2:3018", "cf-ray": "x" }), "production")).toBe(false);
    expect(isAdminRequest(new Headers({ host: "yajang.example.com" }), "development")).toBe(true);
  });
});
