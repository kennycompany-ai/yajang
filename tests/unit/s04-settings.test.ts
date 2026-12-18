// S-04 리뷰 반영 — 설정 저장(POST /api/settings) 입력 검증·같은 출처 확인 (REQ-C05 연관)
import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = mkdtempSync(path.join(tmpdir(), "yajang-s04-"));
const FILE = path.join(dir, "settings.json");
process.env.SETTINGS_FILE = FILE; // settings.ts 가 모듈을 읽을 때 정한다 → import 전에
process.env.ADMIN_PASSWORD = "unit-admin-pass-1234";

type Mod = typeof import("@/lib/settings");
type Route = typeof import("@/app/api/settings/route");
let s: Mod;
let route: Route;
let A: typeof import("@/lib/admin");
let COOKIE = "";
beforeAll(async () => {
  s = await import("@/lib/settings");
  route = await import("@/app/api/settings/route");
  A = await import("@/lib/admin");
  COOKIE = `${A.ADMIN_COOKIE}=${A.login("unit-admin-pass-1234")}`;
});
beforeEach(() => { if (existsSync(FILE)) rmSync(FILE); });

const BAD = ["__proto__", "toString", "constructor", "hasOwnProperty"];

function post(basemap: string, headers: Record<string, string> = {}) {
  const body = new URLSearchParams({ basemap });
  return route.POST(new Request("http://localhost:3000/api/settings", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", host: "yajang.example.com", cookie: COOKIE, ...headers },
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
  it("REQ-C06 관리자 쿠키가 없거나 틀리면 401 이고 저장하지 않는다", async () => {
    for (const cookie of ["", `${A.ADMIN_COOKIE}=forged`, `${A.ADMIN_COOKIE}=`]) {
      if (existsSync(FILE)) rmSync(FILE);
      const r = await post("own", { cookie });
      expect(r.status, cookie).toBe(401);
      expect(existsSync(FILE), cookie).toBe(false);
    }
  });
});

describe("관리자 로그인", () => {
  type LoginRoute = typeof import("@/app/api/admin/login/route");
  const form = (pwd: string, ip: string) => new Request("http://localhost:3000/api/admin/login", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", host: "yajang.example.com", "x-forwarded-proto": "https", "cf-connecting-ip": ip },
    body: new URLSearchParams({ password: pwd }),
  });
  let L: LoginRoute;
  beforeAll(async () => { L = await import("@/app/api/admin/login/route"); });

  it("REQ-C06 맞는 비밀번호면 httpOnly·SameSite=Strict·Secure 쿠키와 /admin 303, 그 쿠키로 저장된다", async () => {
    const r = await L.POST(form("unit-admin-pass-1234", "198.51.100.1"));
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe("/admin");
    const c = r.headers.get("set-cookie") ?? "";
    expect(c).toMatch(/HttpOnly/); expect(c).toMatch(/SameSite=Strict/); expect(c).toMatch(/Secure/);
    expect(A.isAdminCookie(c.split(";")[0].split("=").slice(1).join("="))).toBe(true);
  });

  it("REQ-C06 틀린 비밀번호면 쿠키 없이 /admin?fail=1, 1분에 6번째부터 ?wait=1", async () => {
    for (let k = 0; k < 5; k++) {
      const r = await L.POST(form("wrong-" + k, "198.51.100.9"));
      expect(r.headers.get("location")).toBe("/admin?fail=1");
      expect(r.headers.get("set-cookie")).toBeNull();
    }
    expect((await L.POST(form("unit-admin-pass-1234", "198.51.100.9"))).headers.get("location")).toBe("/admin?wait=1");
  });

  it("REQ-C06 비밀번호 환경변수가 없거나 8자 미만이면 관리자 기능이 닫힌다", () => {
    const keep = process.env.ADMIN_PASSWORD;
    try {
      for (const v of ["", "short"]) {
        process.env.ADMIN_PASSWORD = v;
        expect(A.adminConfigured()).toBe(false);
        expect(A.login(v)).toBeNull();
        expect(A.isAdminCookie("anything")).toBe(false);
      }
    } finally { process.env.ADMIN_PASSWORD = keep; }
  });
});
