import { describe, it, expect } from "vitest";
import { AREA_HINT, areaLine, parseArea } from "@/lib/area";

describe("S-02 바깥 자리 면적 계산", () => {
  it("REQ-D06 0 초과 999 이하·소수 1자리 숫자를 받아들인다", () => {
    expect(parseArea("12")).toBe(12);
    expect(parseArea(" 12.5 ")).toBe(12.5);
    expect(parseArea("999")).toBe(999);
    expect(parseArea("0.5")).toBe(0.5);
    expect(parseArea("1")).toBe(1);
  });

  it("REQ-D06 등록 면적이 있으면 「인허가 등록 면적 X㎡ + 바깥 자리 Y㎡ = 합계 Z㎡ (참고)」", () => {
    expect(areaLine("12", "45.6")).toEqual({ ok: true, text: "인허가 등록 면적 45.6㎡ + 바깥 자리 12㎡ = 합계 57.6㎡ (참고)" });
    expect(areaLine("0.1", "0.2")).toEqual({ ok: true, text: "인허가 등록 면적 0.2㎡ + 바깥 자리 0.1㎡ = 합계 0.3㎡ (참고)" });
    expect(areaLine("999", "33.33")).toEqual({ ok: true, text: "인허가 등록 면적 33.33㎡ + 바깥 자리 999㎡ = 합계 1032.33㎡ (참고)" });
    expect(areaLine("7.5", 40)).toEqual({ ok: true, text: "인허가 등록 면적 40㎡ + 바깥 자리 7.5㎡ = 합계 47.5㎡ (참고)" });
  });

  it("REQ-D06 등록 면적이 없으면 「바깥 자리 Y㎡ (등록 면적 정보 없음)」", () => {
    for (const fa of ["", undefined, null, "0", "abc"]) {
      expect(areaLine("12", fa as string | undefined), String(fa)).toEqual({ ok: true, text: "바깥 자리 12㎡ (등록 면적 정보 없음)" });
    }
  });

  it("REQ-D07 비었거나 숫자가 아니거나 범위 밖이면 합계 없이 안내 문구", () => {
    expect(AREA_HINT).toBe("0보다 크고 999 이하인 숫자(㎡)를 넣어 주세요");
    for (const raw of ["", "  ", "abc", "12a", "0", "0.0", "-3", "999.1", "1000", "12.34", "1e2", "12,5", ".", "1..2", "Infinity", "NaN"]) {
      expect(parseArea(raw), raw).toBeNull();
      expect(areaLine(raw, "45.6"), raw).toEqual({ ok: false, text: AREA_HINT });
      expect(areaLine(raw, ""), raw).toEqual({ ok: false, text: AREA_HINT });
    }
  });

  it("REQ-D07 면적 계산은 순수 함수 — 서버 호출·저장 코드가 없다", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/lib/area.ts", "utf-8");
    for (const w of ["fetch(", "localStorage", "sessionStorage", "document.cookie", "XMLHttpRequest", "sendBeacon"]) expect(src.includes(w), w).toBe(false);
  });
});
