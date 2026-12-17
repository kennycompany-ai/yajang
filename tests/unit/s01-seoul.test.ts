import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { SEOUL_STATUS, ORD_TYPE, sealOf, seoulVerdict, type SeoulStatus } from "@/lib/seoul";

const BANNED = ["영업 가능", "신고만 하면 됨", "민원 줄인다", "세계 최초"];
const ALL = Object.keys(SEOUL_STATUS) as SeoulStatus[];

describe("S-01 판정 문구 사전", () => {
  it("REQ-D10 판정 문구 사전(seoul.ts)의 모든 상태·문장에 금지어가 없다", () => {
    const texts = [
      ...Object.values(SEOUL_STATUS).map((v) => v.label),
      ...Object.values(ORD_TYPE).map((v) => v.label),
      ...ALL.flatMap((st) => { const v = seoulVerdict(st, "관악구", "주거지역 자동 금지 조례", "제2종일반주거지역"); return [v.head, v.basis]; }),
      ...ALL.flatMap((st) => { const v = seoulVerdict(st, "이 구", undefined, ""); return [v.head, v.basis]; }),
    ];
    for (const t of texts) for (const w of BANNED) expect(t, t).not.toContain(w);
  });
  it("REQ-D10 화면 소스(src/app·src/components 의 .ts/.tsx 전체)와 seoul.ts 에 금지어가 없다 (주석 포함)", () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
      const p = path.join(d, n);
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) ? [p] : [];
    });
    const files = [...walk("src/app"), ...walk("src/components"), "src/lib/seoul.ts"];
    expect(files).toContain(path.join("src/components", "BigMap.tsx"));
    for (const f of files) {
      const src = readFileSync(f, "utf-8");
      for (const w of BANNED) expect(src.includes(w), `${f}: ${w}`).toBe(false);
    }
  });
  it("REQ-D01 금지 판정 문장은 「조례상」으로 시작한다", () => {
    expect(seoulVerdict("limit23", "관악구", "", "x").head).toBe("조례상 밤 11시 ~ 아침 7시 바깥 영업 금지");
    expect(seoulVerdict("limit22", "관악구", "", "x").head).toBe("조례상 밤 10시 ~ 아침 6시 바깥 영업 금지");
  });
  it("REQ-D02 도장 — 금지 「조례상」(주홍), 재량 「재량」, 예고 「예고」, 미확인 「확인 필요」, 제한 없음·조례 없음은 없음", () => {
    const want: Record<SeoulStatus, [string, boolean] | null> = {
      limit23: ["조례상", true], limit22: ["조례상", true], disc: ["재량", false], plan: ["예고", false],
      unknown: ["확인 필요", false], free: null, none: null,
    };
    expect(Object.keys(want).sort()).toEqual([...ALL].sort());
    for (const st of ALL) expect(sealOf(st), st).toEqual(want[st]);
  });
  it("REQ-D02 BigMap 은 도장을 seoul.ts 의 sealOf 로 정한다 (따로 매핑하지 않음)", () => {
    const src = readFileSync("src/components/BigMap.tsx", "utf-8");
    expect(src).toMatch(/sealOf as sealFor[^\n]*from "@\/lib\/seoul"/);
    expect(src).toContain("sealFor(sel.st)");
    expect(src).not.toMatch(/\["재량", false\]/);
  });
});
