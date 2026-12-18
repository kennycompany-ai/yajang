// 화면에서 빼는 가게 (Kenny 지시 2026-12-19) — 가게 앞 도로가 엉뚱하게 잡히는 곳.
// 남현동 사전 자료(namhyeon.json)·서울 검색·지도 가게 점(사장님·구청) 모두에서 뺀다. 원본 자료 파일은 그대로 둔다.
export const HIDDEN_SHOP_IDS: readonly string[] = [
  "3200000-101-2017-00050", // 신셰프양꼬치훠꿔전문점
  "3200000-101-2021-00413", // 달빛 정원
];
export const HIDDEN_SET = new Set(HIDDEN_SHOP_IDS);
