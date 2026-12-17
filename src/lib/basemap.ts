// 지도 화면의 바탕지도 시작값·버튼 사용 가능 여부 — BigMap 이 쓰고, 키 유무 분기(REQ-C03)는 unit 으로 확인한다.
export type Basemap = "vworld" | "satellite" | "own";

/** 시작 바탕 — 브이월드 인증키가 없으면 설정값과 관계없이 공공데이터 지도 */
export function initialBase(key: string, def: Basemap): Basemap {
  return key ? def : "own";
}

/** 바탕 버튼을 누를 수 없는가 — 브이월드 두 버튼은 키가 있어야 쓸 수 있다 */
export function baseDisabled(b: Basemap, key: string): boolean {
  return b !== "own" && !key;
}
