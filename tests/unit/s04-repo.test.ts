// S-04 제출 준비 — README 표 · 추적 파일의 비밀·내부 경로 검사 (공개 레포 대비)
import { describe, it, expect } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { SOURCES } from "@/lib/sources";

/** git 이 추적하는 파일 (지워진 채 아직 커밋 안 된 파일은 뺀다) */
const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf-8" })
  .split("\0")
  .filter((f) => f && existsSync(f));

/** 글자 파일만 (NUL 바이트가 있으면 바이너리로 본다) */
function textOf(f: string): string | null {
  const b = readFileSync(f);
  if (b.subarray(0, 8000).includes(0)) return null;
  return b.toString("utf-8");
}

/** 걸린 줄을 「파일:줄」 목록으로 */
function hits(files: string[], re: RegExp, allow: (f: string, line: string) => boolean = () => false) {
  const out: string[] = [];
  for (const f of files) {
    const t = textOf(f);
    if (t === null) continue;
    t.split("\n").forEach((line, i) => {
      re.lastIndex = 0;
      if (re.test(line) && !allow(f, line)) out.push(`${f}:${i + 1}: ${line.trim().slice(0, 120)}`);
    });
  }
  return out;
}

describe("S-04 README", () => {
  const readme = readFileSync("README.md", "utf-8");

  it("REQ-I02 README 에 화면 경로 6개가 표로 있다", () => {
    for (const p of ["/", "/sources", "/gu", "/gu/rules", "/gu/settings", "/shop/[id]"]) {
      expect(readme, p).toMatch(new RegExp("^\\|\\s*`" + p.replace(/[[\]/]/g, "\\$&") + "`\\s*\\|", "m"));
    }
  });

  it("REQ-I02 README 데이터 출처 표 = src/lib/sources.ts (양방향 — 행 수·순서·이름·링크·기관·방식·기준일·쓰는 곳)", () => {
    const lines = readme.split("\n");
    const start = lines.findIndex((l) => /^\|\s*데이터\s*\|\s*제공 기관\s*\|/.test(l));
    expect(start, "README 에 출처 표 머리줄 없음").toBeGreaterThan(-1);
    const body: string[] = [];
    for (let i = start + 2; i < lines.length && lines[i].startsWith("|"); i++) body.push(lines[i]);
    const cells = (l: string) => l.replace(/^\|\s*|\s*\|\s*$/g, "").split(/\s*\|\s*/);
    const fromReadme = body.map((l) => {
      const [nameCell, org, method, at, usedFor] = cells(l);
      const m = nameCell.match(/^\[(.+)\]\((.+)\)$/);
      return { name: m ? m[1] : nameCell, url: m ? m[2] : undefined, org, method, at, usedFor };
    });
    const fromCode = SOURCES.map((s) => ({ name: s.name, url: s.url, org: s.org, method: s.method, at: s.at, usedFor: s.usedFor }));
    // README 에만 있는 행·sources.ts 에만 있는 행·칸 값 차이 모두 실패
    expect(fromReadme).toEqual(fromCode);
  });

  it("REQ-I02 README 출처 표에 서울 전체 음식점 인허가·토지·건물·도로·역·조례가 들어 있다", () => {
    for (const w of ["일반음식점 인허가", "휴게음식점 인허가", "토지이용계획", "토지소유", "GIS건물", "도로구간", "역사마스터", "조례"]) {
      expect(readme, w).toContain(w);
    }
  });

  it("REQ-I02 README 에 금지 표현이 없고 「확인 출발점, 증명 아님」 원칙을 적는다", () => {
    for (const w of ["영업 가능", "신고만 하면", "민원 줄", "세계 최초", "전체 정확도"]) expect(readme, w).not.toContain(w);
    expect(readme).toContain("확인 출발점, 증명 아님");
    expect(readme).toMatch(/Pretendard/);
    expect(readme).toContain("public/fonts/pretendard/LICENSE.txt");
    expect(readme).toContain(".env.example");
    // 개인 연락처 없음
    expect(readme).not.toMatch(/\b01[016789]-?\d{3,4}-?\d{4}\b/);
    expect(readme).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
  });
});

describe("S-04 비밀 점검", () => {
  it("REQ-I03 추적 파일에 .env.example 외의 .env* 파일이 없다", () => {
    const envs = tracked.filter((f) => /(^|\/)\.env/.test(f) && f !== ".env.example");
    expect(envs).toEqual([]);
  });

  it("REQ-I03 추적 파일에 API 키 형태 문자열이 없다", () => {
    const patterns: [string, RegExp][] = [
      ["OpenAI·Anthropic 형 sk-", /\bsk-[A-Za-z0-9_-]{20,}/],
      ["Google API 키", /\bAIza[0-9A-Za-z_-]{30,}/],
      ["Gemini 새 형식 키", /\bAQ\.[A-Za-z0-9_-]{20,}/],
      ["브이월드 키 (대문자 UUID)", /\b[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}\b/],
      ["GitHub 토큰", /\bgh[pousr]_[A-Za-z0-9]{30,}/],
      ["Slack 토큰·웹훅", /xox[abpr]-[A-Za-z0-9-]{10,}|hooks\.slack\.com\/services\//],
      ["AWS 키", /\bAKIA[0-9A-Z]{16}\b/],
      ["개인 키", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
      // 키·토큰·비밀 이름 옆에 붙은 16자 이상 값 (환경변수 대입·JSON·URL 쿼리)
      ["이름 옆 긴 값", /(key|token|secret|password|serviceKey)\w*["']?\s*[:=]\s*["']?[A-Za-z0-9+/_.~-]{16,}/i],
      // 키 이름 근처(40자 안) 숫자·글자가 섞인 32자 이상 hex·base64 덩어리 (URL 경로의 / 는 덩어리를 끊는다)
      ["키 근처 긴 덩어리", /(key|token|secret)[^\n]{0,40}?\b(?=[A-Za-z0-9+_-]*\d)(?=[A-Za-z0-9+_-]*[A-Za-z])[A-Za-z0-9+_-]{32,}={0,2}/i],
    ];
    // 허용 목록 — 키가 아닌데 모양이 걸리는 것만, 사유와 함께
    const allow = (f: string, line: string) =>
      f === "package-lock.json" || // 패키지 무결성 해시(integrity sha512-…)
      f.startsWith("public/maplibre/") || // 지도 라이브러리 번들(압축 JS) — 외부 배포본 그대로
      f.startsWith("tests/unit/s04-") || // 이 검사 파일 자체(패턴 글자)
      /(?:process\.env|os\.environ|env_get|\$\{?)[\w.[\]"'(]*\b[A-Z_]*(KEY|TOKEN|SECRET|PASSWORD)\b/.test(line) || // 값이 아니라 변수 이름 참조
      /(KEY|TOKEN|SECRET|PASSWORD)\w*=(CHANGE-ME|changeme|dev-secret-change-me)?\s*$/.test(line); // 빈 값·자리표시
    const found = patterns.flatMap(([name, re]) => hits(tracked, re, allow).map((h) => `[${name}] ${h}`));
    expect(found).toEqual([]);
  });

  it("REQ-I03 로컬 .env 의 실제 비밀 값이 추적 파일 어디에도 없다", () => {
    if (!existsSync(".env")) return; // .env 없는 환경(CI 등)에선 이 대조만 건너뜀 — 위 모양 검사는 그대로 돈다
    const secrets = readFileSync(".env", "utf-8")
      .split("\n")
      .map((l) => l.match(/^([A-Z0-9_]*(KEY|TOKEN|SECRET|PASSWORD)[A-Z0-9_]*)=["']?(.*?)["']?\s*$/))
      .filter((m): m is RegExpMatchArray => !!m && m[3].length >= 12)
      .map((m) => ({ name: m[1], value: m[3] }));
    const found: string[] = [];
    for (const f of tracked) {
      const t = textOf(f);
      if (t === null) continue;
      for (const s of secrets) if (t.includes(s.value)) found.push(`${f}: ${s.name} 값`);
    }
    expect(found).toEqual([]);
  });
});

describe("S-04 내부 경로 점검", () => {
  // 금지어를 이 파일에 그대로 쓰면 스스로 걸리므로 조합한다
  const DRIVE = "g" + "drive";
  const IMP = "." + "impeccable" + "/";
  const DEV_HOST = "dev" + "\\." + "kennycompany" + "\\.co\\.kr"; // 내부 개발 서버 도메인
  const VPN_IP = "100" + "\\.114\\.46\\.110"; // 개발 서버 VPN 주소

  it("REQ-I04 내부 설계 메모 폴더가 추적되지 않는다", () => {
    expect(tracked.filter((f) => f.startsWith(IMP) || f.includes("/" + IMP))).toEqual([]);
  });

  it("REQ-I04 추적 파일 내용에 개발 PC 경로·내부 드라이브 경로·설계 메모 폴더·내부망 주소가 없다", () => {
    const pats = [
      "/(?:home|Users)/[A-Za-z0-9._-]+/", // 사람 홈 폴더 (리눅스·맥)
      "~/\\.config/", // 홈 아래 비밀 폴더
      IMP.replace(".", "\\."),
      "\\b" + DRIVE + "\\b",
      DEV_HOST,
      VPN_IP,
      "\\b100\\.(?:6[4-9]|[7-9]\\d|1[01]\\d|12[0-7])\\.\\d{1,3}\\.\\d{1,3}\\b", // VPN(CGNAT) 대역 주소 전체
    ];
    const re = new RegExp(pats.join("|"), "i");
    const allow = (f: string, line: string) =>
      (f === ".gitignore" && line.trim() === IMP) || // 설계 메모 폴더를 추적에서 빼는 규칙 한 줄 (경로 노출 아님)
      /~\/\.cache\/ms-playwright/.test(line); // Playwright 도구 기본 설치 경로 — 사람·PC 정보 없음
    expect(hits(tracked, re, allow)).toEqual([]);
  });
});
