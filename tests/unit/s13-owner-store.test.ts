// T-159 §10 사장님 기록(브라우저 저장) — 빈 상태·깨진 값·막힌 저장소에서도 안전
import { describe, expect, it } from "vitest";
import { addInbox, markRead, readInbox, addDoc, answer, clearAll, conversionOf, DOCS_KEY, kindOf, listShops, readDocs, readShop, saveInfo, setAlarm, shopKey, EMPTY_INFO } from "@/lib/owner-store";

function fake() {
  const m = new Map<string, string>();
  return {
    m,
    get length() { return m.size; },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}
const ID = "3200000-101-2012-00235";

describe("owner-store @S-13", () => {
  it("처음 온 사람 = 빈 상태", () => {
    const st = fake();
    expect(readShop(ID, st)).toBeNull();
    expect(readDocs(st)).toEqual([]);
    expect(listShops(st)).toEqual([]);
  });
  it("저장소가 없거나(서버) 막혀도 던지지 않는다", () => {
    expect(readShop(ID, null)).toBeNull();
    expect(answer(ID, "yes_filed", null)).toBeNull();
    const broken = { ...fake(), getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("quota"); } };
    expect(readShop(ID, broken)).toBeNull();
    expect(answer(ID, "no", broken)).toBeNull();
    expect(addDoc({ code: "YJ-A", shopId: ID, issued: "2026-12-19" }, broken)).toBe(false);
  });
  it("답·가게 정보·알림이 키 yj.v1.shop.{id} 한 곳에 쌓인다", () => {
    const st = fake();
    answer(ID, "yes_unfiled", st);
    saveInfo(ID, { ...EMPTY_INFO, openDays: ["금", "토"], menuTypes: ["구이"], menus: [" 삼겹살 ", "", "목살", "항정", "껍데기"] }, st);
    setAlarm(ID, true, st);
    const r = readShop(ID, st)!;
    expect([...st.m.keys()]).toEqual([shopKey(ID)]);
    expect(r).toMatchObject({ yajang: "yes", filed: false, alarmOn: true });
    expect(r.info!.menus).toEqual(["삼겹살", "목살", "항정"]);
    expect(kindOf(r)).toBe("yes_unfiled");
    answer(ID, "yes_filed", st);
    expect(kindOf(readShop(ID, st))).toBe("yes_filed");
    expect(readShop(ID, st)!.info!.openDays).toEqual(["금", "토"]);
  });
  it("깨진 값은 모양을 맞춰 읽는다", () => {
    const st = fake();
    st.setItem(shopKey(ID), JSON.stringify({ yajang: "maybe", info: { openDays: ["금", "x"], tables: "3" } }));
    st.setItem(DOCS_KEY, "{not json");
    expect(readShop(ID, st)).toMatchObject({ yajang: null, info: { openDays: ["금"], tables: null, menus: [] } });
    expect(readDocs(st)).toEqual([]);
  });
  it("문서확인번호 목록: 최근 것 먼저·중복 없음", () => {
    const st = fake();
    addDoc({ code: "YJ-1", shopId: ID, issued: "2026-12-19" }, st);
    addDoc({ code: "YJ-2", shopId: ID, issued: "2026-12-19" }, st);
    addDoc({ code: "YJ-1", shopId: ID, issued: "2026-12-19" }, st);
    expect(readDocs(st).map((d) => d.code)).toEqual(["YJ-1", "YJ-2"]);
  });
  it("전환 현황·내 기록 지우기", () => {
    const st = fake();
    answer("a", "yes_unfiled", st); answer("a", "yes_filed", st); answer("b", "yes_unfiled", st); answer("c", "no", st); answer("d", "yes_filed", st);
    addDoc({ code: "YJ-1", shopId: "a", issued: "2026-12-19" }, st);
    st.setItem("other", "keep");
    expect(conversionOf(listShops(st))).toEqual({ yes: 3, filed: 2, unfiled: 1, converted: 1 });
    expect(clearAll(st)).toBe(true);
    expect([...st.m.keys()]).toEqual(["other"]);
  });
  it("알림함: 가게·날짜·종류마다 한 장, 안 읽음 → 읽음", () => {
    const st = fake();
    const base = { shopId: ID, name: "명문삼겹살", date: "2026-12-19", title: "오늘의 가게 브리핑", body: "밤 11시 정리" };
    expect(addInbox({ ...base, kind: "daily" }, st)).toBe(true);
    expect(addInbox({ ...base, kind: "daily" }, st)).toBe(false);
    addInbox({ ...base, kind: "close" }, st);
    expect(readInbox(st).filter((x) => !x.read)).toHaveLength(2);
    markRead("daily:" + ID + ":2026-12-19", st);
    expect(readInbox(st).filter((x) => !x.read).map((x) => x.kind)).toEqual(["close"]);
    markRead(undefined, st);
    expect(readInbox(st).every((x) => x.read)).toBe(true);
  });
});
