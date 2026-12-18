// T-88 원문 대조 — 조 제목 + 항 하나를 이어 붙인 AI 인용도 원문에 있음으로 본다
import { describe, expect, it } from "vitest";
import { quoteFound } from "../../src/lib/extract";
import ords from "../../src/data/rules/ordinances.json";
import saved from "../../src/data/rules/saved-drafts.json";

const arts = (gu: string) => (ords as unknown as Record<string, { ordin: { articles: string[] } }>)[gu].ordin.articles;

describe("quoteFound", () => {
  it("중구 저장 초안의 인용(제6조 제목 + ②항)은 원문에 있음", () => {
    const q = (saved as unknown as Record<string, { rules: { quote: string }[] }>).junggu.rules[0].quote;
    expect(quoteFound(q, arts("junggu"))).toBe(true);
  });
  it("공백·줄바꿈 차이는 무시", () => {
    expect(quoteFound("일반주거지역에서는   23:00부터\n다음날 07:00까지", arts("junggu"))).toBe(true);
  });
  it("원문에 없는 문장·다른 조 제목에 붙인 항은 못 찾음", () => {
    expect(quoteFound("일반주거지역에서는 22:00부터 옥외영업을 금지한다.", arts("junggu"))).toBe(false);
    expect(quoteFound("제7조(행정조치) ② 제1항에 따라 지역주민의 불편 최소화를 위하여", arts("junggu"))).toBe(false);
    expect(quoteFound("", arts("junggu"))).toBe(false);
  });
});

describe("T-88 조례 없는 구 확인서 문구", () => {
  it("시간 규칙 대신 남은 확인(② 신고 · ③ 땅 주인)을 안내", async () => {
    const { seoulVerdict } = await import("../../src/lib/seoul");
    const v = seoulVerdict("none", "강남구", undefined, "제3종일반주거지역");
    expect(v.head).toBe("확인된 구 옥외영업 조례 없음");
    expect(v.basis).toContain("남은 확인: ② 영업장 면적 변경신고 · ③ 바깥 자리 땅 주인(사용권한)");
  });
});
