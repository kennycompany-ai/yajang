import { describe, expect, it } from "vitest";
import { PLACES, PLACE_MAX_KM, distText, kNightOf, nearestPlace } from "@/lib/crowd";

describe("citydata 121곳 — 가장 가까운 장소", () => {
  it("121곳 모두 서울 안 좌표", () => {
    expect(PLACES).toHaveLength(121);
    for (const p of PLACES) {
      expect(p.lat).toBeGreaterThan(37.4);
      expect(p.lat).toBeLessThan(37.72);
      expect(p.lon).toBeGreaterThan(126.76);
      expect(p.lon).toBeLessThan(127.19);
    }
  });
  it("천호역 바로 옆 가게는 천호역, 거리 m", () => {
    const p = nearestPlace(37.5385, 127.1230);
    expect(p?.name).toBe("천호역");
    expect(p!.m).toBeGreaterThan(0);
    expect(p!.m).toBeLessThan(PLACE_MAX_KM * 1000);
  });
  it("1.5km 넘게 떨어지면 null", () => {
    expect(nearestPlace(37.2, 127.5)).toBeNull();
  });
  it("K 는 가까운 상권이 1km 안일 때만", () => {
    const sadang = PLACES.find((p) => p.code === "POI029")!;
    expect(kNightOf(sadang)).toBeCloseTo(sadang.night / 13.5);
    const far = PLACES.find((p) => p.trdarKm > 1)!;
    expect(kNightOf(far)).toBeNull();
  });
  it("거리 표시", () => {
    expect(distText(40)).toBe("바로 앞");
    expect(distText(412)).toBe("400m");
  });
});
