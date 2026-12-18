import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { SOURCES, CASE_CHECK, shopCounts, statusCounts, num, type ShopStats } from "@/lib/sources";
import { SEOUL_STATUS } from "@/lib/seoul";

const stats = JSON.parse(readFileSync("public/boundary/seoul-shops-stats.json", "utf-8")) as ShopStats;

describe("S-03 데이터 출처 단일 소스", () => {
  it("REQ-G02 출처마다 이름·제공 기관·받는 방식·쓰는 곳이 있고, 기준일 칸이 있다", () => {
    expect(SOURCES.length).toBeGreaterThanOrEqual(15);
    expect(SOURCES.map((s) => s.id)).toContain("food_sanitation_rule");
    for (const s of SOURCES) {
      for (const k of ["name", "org", "method", "usedFor"] as const) expect(s[k].trim(), `${s.id}.${k}`).not.toBe("");
      expect(s.at.trim(), `${s.id}.at`).not.toBe("");
    }
    expect(new Set(SOURCES.map((s) => s.id)).size).toBe(SOURCES.length);
  });

  it("REQ-G02 서울 열린데이터광장 데이터만 「서울 열린데이터」 표시 대상이다", () => {
    const seoul = SOURCES.filter((s) => s.seoulOpenData).map((s) => s.id).sort();
    expect(seoul).toEqual(["LOCALDATA_072404", "LOCALDATA_072405", "citydata_sadang", "spop_dong", "subway_line", "subway_master", "upis_road", "fire_hydrant", "sdot"].sort());
    for (const s of SOURCES) expect(s.seoulOpenData, s.id).toBe(s.org.includes("서울 열린데이터광장"));
  });

  it("REQ-G02 음식점 인허가 기준일은 판정 데이터 생성 시각(fetched_at)과 같다", () => {
    for (const id of ["LOCALDATA_072404", "LOCALDATA_072405"]) expect(SOURCES.find((s) => s.id === id)!.at).toContain(stats.fetched_at);
  });

  it("REQ-G03 가게 수 — 전체 = 연결 + 미연결(사유별 합), 서비스별 영업 중 합과도 같다", () => {
    const c = shopCounts(stats);
    expect(c.mapped).toBe(stats.mapped);
    expect(c.reasons).toEqual([["좌표 없음", stats.missing["좌표 없음"]], ["필지 30m 밖", stats.missing["필지 30m 밖"]]]);
    expect(c.missing).toBe(stats.missing["좌표 없음"] + stats.missing["필지 30m 밖"]);
    expect(c.total).toBe(c.mapped + c.missing);
    expect(c.total).toBe(Object.values(stats.services).reduce((a, s) => a + s.open, 0));
  });

  it("REQ-G04 판정 상태별 가게 수 — 이름은 SEOUL_STATUS label, 종류(k:) 칸은 빼고, 합은 연결한 수", () => {
    const rows = statusCounts(stats);
    for (const r of rows) {
      expect(r.label).toBe(SEOUL_STATUS[r.st].label);
      expect(r.n).toBe(stats.total[r.st]);
    }
    expect(rows.map((r) => r.st)).not.toContain("k:일반음식점");
    expect(rows.reduce((a, r) => a + r.n, 0)).toBe(stats.mapped);
  });

  it("REQ-G03 숫자는 천 단위 쉼표", () => {
    expect(num(145441)).toBe("145,441");
    expect(num(1)).toBe("1");
  });

  it("REQ-G05 사례 검증 수치 — 남현동 190 = 일치 169 + 불일치 0 + 대장 없음 21, 판정 데이터의 대조 결과와 같다", () => {
    expect(CASE_CHECK).toMatchObject({ area: "관악구 남현동", total: 190, match: 169, mismatch: 0, noLedger: 21 });
    expect(CASE_CHECK.match + CASE_CHECK.mismatch + CASE_CHECK.noLedger).toBe(CASE_CHECK.total);
    const nh = JSON.parse(readFileSync("src/data/namhyeon.json", "utf-8"));
    expect(nh.total).toBe(CASE_CHECK.total);
    expect(nh.crosscheck["일치"]).toBe(CASE_CHECK.match);
    expect(nh.crosscheck["건축물대장 없음"]).toBe(CASE_CHECK.noLedger);
    expect(nh.crosscheck["불일치"] ?? 0).toBe(CASE_CHECK.mismatch);
  });

  it("REQ-G05 /sources 소스와 sources.ts 에 「전체 정확도」가 없다", () => {
    const files = [...readdirSync("src/app/sources").map((n) => path.join("src/app/sources", n)), "src/lib/sources.ts"];
    expect(files).toContain(path.join("src/app/sources", "page.tsx"));
    for (const f of files) expect(readFileSync(f, "utf-8").includes("전체 정확도"), f).toBe(false);
  });
});
