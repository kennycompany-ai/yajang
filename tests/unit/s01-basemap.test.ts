import { describe, it, expect } from "vitest";
import { baseDisabled, initialBase } from "@/lib/basemap";

describe("S-01 바탕지도 시작값", () => {
  it("REQ-C03 브이월드 인증키가 없으면 설정값과 관계없이 공공데이터 지도로 시작한다", () => {
    expect(initialBase("", "vworld")).toBe("own");
    expect(initialBase("", "satellite")).toBe("own");
    expect(initialBase("", "own")).toBe("own");
  });
  it("REQ-C03 인증키가 있으면 설정의 기본 바탕으로 시작한다", () => {
    expect(initialBase("KEY", "vworld")).toBe("vworld");
    expect(initialBase("KEY", "satellite")).toBe("satellite");
    expect(initialBase("KEY", "own")).toBe("own");
  });
  it("REQ-C03 인증키가 없으면 브이월드 두 버튼(일반지도·항공사진)은 누를 수 없고 공공데이터 지도 버튼만 쓸 수 있다", () => {
    expect(baseDisabled("vworld", "")).toBe(true);
    expect(baseDisabled("satellite", "")).toBe(true);
    expect(baseDisabled("own", "")).toBe(false);
    expect(baseDisabled("vworld", "KEY")).toBe(false);
    expect(baseDisabled("satellite", "KEY")).toBe(false);
  });
  it("REQ-C03 BigMap 이 시작 바탕·버튼 비활성에 이 함수를 쓴다", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/components/BigMap.tsx", "utf-8");
    expect(src).toMatch(/useState<Basemap>\(initialBase\(vworldKey, defaultBasemap\)\)/);
    expect(src).toMatch(/disabled=\{baseDisabled\(b, vworldKey\)\}/);
  });
});
