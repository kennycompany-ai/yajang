import { describe, it, expect } from "vitest";
import { SEOUL_STATUS } from "@/lib/seoul";

describe("S-00 하네스 동작 확인", () => {
  it("판정 상태 7가지가 정의돼 있다", () => {
    expect(Object.keys(SEOUL_STATUS)).toHaveLength(7);
  });
});
