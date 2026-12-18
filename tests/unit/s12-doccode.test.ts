// T-159 §8 문서확인번호 — 만들기·풀기·확인 글자·오타 안내
import { describe, expect, it } from "vitest";
import { ALPHA, decodeDoc, encodeDoc, normalize } from "@/lib/doccode";

const D = { shopId: "3200000-101-2012-00235", area: 12.5, issued: "2026-12-19" };

describe("문서확인번호 @S-12", () => {
  it("형식 YJ-XXXX-XXXX-XXXX, 32글자 안(I L O U 없음)", () => {
    const c = encodeDoc(D)!;
    expect(c).toMatch(/^YJ-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(ALPHA).toHaveLength(32);
  });
  it("만든 번호를 풀면 가게 번호·바깥 면적·발급일이 그대로", () => {
    for (const d of [D, { shopId: "3240000-104-3992-76667", area: 204.7, issued: "2027-05-27" }, { shopId: "3000000-101-1007-00001", area: 0, issued: "2026-01-01" }]) {
      expect(decodeDoc(encodeDoc(d)!)).toEqual({ ok: true, ...d });
    }
  });
  it("소문자·공백·하이픈 없음·O/I/L 섞어 써도 읽는다", () => {
    const c = encodeDoc(D)!;
    const messy = " " + c.toLowerCase().replace(/-/g, " ").replace(/0/g, "o").replace(/1/g, "l") + " ";
    expect(decodeDoc(messy)).toMatchObject({ ok: true, shopId: D.shopId });
    expect(normalize("yj-io0l")).toBe("1001");
  });
  it("한 글자 오타는 모두 잡는다 (확인 글자)", () => {
    const core = normalize(encodeDoc(D)!);
    for (let i = 0; i < 12; i++) for (const ch of ALPHA) {
      if (ch === core[i]) continue;
      const bad = core.slice(0, i) + ch + core.slice(i + 1);
      expect(decodeDoc(bad).ok, bad).toBe(false);
    }
  });
  it("잘못된 번호 안내 — 빈칸·글자 수·없는 글자·확인 글자", () => {
    expect(decodeDoc("")).toMatchObject({ ok: false, reason: expect.stringContaining("넣어") });
    expect(decodeDoc("YJ-1234-5678")).toMatchObject({ ok: false, reason: expect.stringContaining("글자 수") });
    expect(decodeDoc("YJ-UUUU-5678-9ABC")).toMatchObject({ ok: false, reason: expect.stringContaining("쓰지 않는 글자") });
    const core = normalize(encodeDoc(D)!);
    const swapped = core.slice(0, 11) + ALPHA[(ALPHA.indexOf(core[11]) + 1) % 32];
    expect(decodeDoc(swapped)).toMatchObject({ ok: false, reason: expect.stringContaining("확인 글자") });
  });
  it("담을 수 없는 값은 null", () => {
    expect(encodeDoc({ ...D, shopId: "abc" })).toBeNull();
    expect(encodeDoc({ ...D, area: 300 })).toBeNull();
    expect(encodeDoc({ ...D, issued: "2025-12-31" })).toBeNull();
  });
});
