import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { SEOUL_STATUS, ORD_TYPE, seoulVerdict, type SeoulStatus } from "@/lib/seoul";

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
  it("REQ-D10 seoul.ts·BigMap.tsx 소스 문자열에 금지어가 없다", () => {
    for (const f of ["src/lib/seoul.ts", "src/components/BigMap.tsx"]) {
      const src = readFileSync(f, "utf-8");
      for (const w of BANNED) expect(src.includes(w), `${f}: ${w}`).toBe(false);
    }
  });
  it("REQ-D01 금지 판정 문장은 「조례상」으로 시작한다", () => {
    expect(seoulVerdict("limit23", "관악구", "", "x").head).toBe("조례상 밤 11시 ~ 아침 7시 바깥 영업 금지");
    expect(seoulVerdict("limit22", "관악구", "", "x").head).toBe("조례상 밤 10시 ~ 아침 6시 바깥 영업 금지");
  });
});
