import { describe, it, expect, vi, afterEach } from "vitest";
import { sadangNow } from "@/lib/citydata";
import { data } from "@/lib/shops";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("S-01 사당역 인파", () => {
  const saved = data.citydata as { area: string; time: string; lvl: string; min: number; max: number };

  it("REQ-H01 실시간 조회가 실패(네트워크 오류)하면 저장값과 그 기준 시각을 돌려준다", async () => {
    vi.stubEnv("SEOUL_OPENAPI_KEY", "TEST");
    const f = vi.fn().mockRejectedValue(new Error("network down"));
    vi.stubGlobal("fetch", f);
    const r = await sadangNow();
    expect(f).toHaveBeenCalledOnce();
    expect(r.live).toBe(false);
    expect(r.time).toBe(saved.time);
    expect(r.time).toMatch(/\d{4}-\d{2}-\d{2}/);
    expect([r.area, r.lvl, r.min, r.max]).toEqual([saved.area, saved.lvl, saved.min, saved.max]);
    expect(r.note).toBe("지금 조회 실패 — 저장된 값");
  });

  it("REQ-H01 응답에 자료가 없으면 저장값으로 돌아간다", async () => {
    vi.stubEnv("SEOUL_OPENAPI_KEY", "TEST");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ RESULT: { CODE: "ERROR-500" } }))));
    const r = await sadangNow();
    expect(r.live).toBe(false);
    expect(r.time).toBe(saved.time);
  });

  it("REQ-H01 인증키가 없으면 조회하지 않고 저장값을 돌려준다", async () => {
    vi.stubEnv("SEOUL_OPENAPI_KEY", "");
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const r = await sadangNow();
    expect(f).not.toHaveBeenCalled();
    expect(r.live).toBe(false);
    expect(r.time).toBe(saved.time);
    expect(r.note).toBe("인증키 미설정 — 저장된 값");
  });

  it("REQ-H01 실시간 조회가 되면 그 값을 돌려준다", async () => {
    vi.stubEnv("SEOUL_OPENAPI_KEY", "TEST");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ "SeoulRtd.citydata_ppltn": [
      { AREA_NM: "사당역", PPLTN_TIME: "2026-12-18 05:00", AREA_CONGEST_LVL: "여유", AREA_PPLTN_MIN: "1000", AREA_PPLTN_MAX: "1500" }] }))));
    const r = await sadangNow();
    expect(r).toEqual({ live: true, area: "사당역", time: "2026-12-18 05:00", lvl: "여유", min: 1000, max: 1500 });
  });
});
