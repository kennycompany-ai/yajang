// 기본 보고서(/shop/[id]/report)·체크 저장·구청 신고 전환 현황의 단일 출처 (5.4판 §3·§4-3·§4-4, T-161)
import minwon from "@/data/minwon.json";
import type { Shop } from "@/lib/shops";
import { frontOf, layout, toUV } from "@/lib/roadfront";

export const KINDS = ["yes_filed", "yes_unfiled", "no", "start", "end"] as const;
export type Kind = (typeof KINDS)[number];
export const isKind = (k: string): k is Kind => (KINDS as readonly string[]).includes(k);

export const KIND_LABEL: Record<Kind, string> = {
  yes_filed: "야장 해요 · 바깥 신고 했어요",
  yes_unfiled: "야장 해요 · 아직 신고 안 했어요",
  no: "야장 안 해요",
  start: "🏮 야장 시작",
  end: "🧹 정리 완료",
};
export const kindLabel = (k: string) => (isKind(k) ? KIND_LABEL[k] : k);

/** 신고 상태 — 이 가게의 마지막 yes_* 기록(없으면 「아직」으로 본다) */
export type Filed = "yes_filed" | "yes_unfiled";
export function filedOf(rows: { kind: string }[]): Filed {
  // rows 는 최신순
  const r = rows.find((x) => x.kind === "yes_filed" || x.kind === "yes_unfiled");
  return (r?.kind as Filed) ?? "yes_unfiled";
}

/** 신고 전환 — 「아직」 기록 뒤에 「했어요」 기록이 있는 가게 (기록은 오래된 순으로 넘긴다) */
export function convertedShops(rows: { shopId: string; kind: string }[]): Set<string> {
  const seenUnfiled = new Set<string>();
  const conv = new Set<string>();
  for (const r of rows) {
    if (r.kind === "yes_unfiled") seenUnfiled.add(r.shopId);
    else if (r.kind === "yes_filed" && seenUnfiled.has(r.shopId)) conv.add(r.shopId);
  }
  return conv;
}
/** 5곳 미만 묶음은 숫자를 공개하지 않는다 (5.4판 §4) */
export const PUBLISH_MIN = 5;

/** 조례 종료 30분 전 알림 — 금지 시작 시각 기준 */
export function alertOf(s: Shop): { alert: string; stop: string; est: boolean } | null {
  if (s.st === "limit23" || s.st === "limit23est") return { alert: "22:30", stop: "23:00", est: s.st === "limit23est" };
  if (s.st === "limit22") return { alert: "21:30", stop: "22:00", est: false };
  return null;
}

/** 합법 패키지 — 5.4판 §4-3 관악 표 그대로 */
export type Step = { no: string; what: string; doc: string; when: string; cost: string; f: string };
export const PACKAGE: Step[] = [
  { no: "1", what: "바깥 영업 가능 여부·시간", doc: "사전 점검표", when: "관악: 일반주거 23~07시, 전용주거 22~06시 바깥 영업 금지", cost: "—", f: "F-709·900" },
  {
    no: "2", what: "도로점용 허가 (바깥 자리가 도로 위일 때)",
    doc: "도로점용허가 신청서(별지 제24호) + 설계도면(참고 도면 PDF를 사장님이 실측해 고친 것) · 관악구 도시관리과 또는 road.gwanak.go.kr",
    when: "처리 5일 (특별시 도로 일반점용)",
    cost: "신청 수수료 1,000원 + 연 점용료 = 공시지가 × 면적 × 0.05 × 개월/12 (금액은 공시지가 조회 뒤 채움)",
    f: "F-323·816·836·811·812",
  },
  { no: "2′", what: "사유지 사용 권한 (남의 땅일 때)", doc: "사용계약서 + 등기사항증명서 / 집합건물은 관리단 전용사용 확인서", when: "—", cost: "—", f: "F-332·822·900" },
  {
    no: "3", what: "영업장 면적 변경신고",
    doc: "변경신고서(별지 제41호) + 2의 허가증(또는 2′) + 배치도·바깥 자리 사진 · 관악구 위생과",
    when: "바꾼 날부터 7일 안 · 접수 → 관련 부서 협의 → 현장 확인 → 허가증",
    cost: "9,300원 (전자 8,300원)", f: "F-321·332·822·343",
  },
  {
    no: "4", what: "지켜야 할 것",
    doc: "바깥 조리 금지(단순 가열 포함) · 촛불·난로 금지 · 고정 구조물 금지 · 실내+바깥 100㎡ 이상이면 재난배상책임보험",
    when: "—", cost: "—", f: "F-908·884·821·907",
  },
  {
    no: "5", what: "매년·변경",
    doc: "점용료 납부 · 점용 기간 연장 · 면적이 바뀌면 다시 신고 · 끝나면 원상회복",
    when: "만료 전 / 바꾼 날부터 7일 안", cost: "기간 연장 1,000원", f: "F-325·323·321·706",
  },
];
export const PENALTY = {
  text: "영업장 밖 영업: 1차 시정명령 → 2차 영업정지 7일 → 3차 15일 · 허가 없는 도로 점용: 2년 이하 징역 또는 2천만원 이하 벌금 · 허가 면적 초과: 과태료(관악 1㎡ 이하 5만원부터, 상한 200만원)",
  f: "F-302·815·814",
};
export const CONTACTS = [
  { dept: "관악구 위생과", num: "02-879-7255" },
  { dept: "관악구 위생과 식품위생팀", num: "02-879-7257" },
  { dept: "관악구 도시관리과 가로정비팀", num: "02-879-6726" },
  { dept: "관악구청 대표", num: "02-879-5000" },
];
/** 신고 함 — 유지할 것 */
export const KEEP = [
  "도로점용 허가 기간 — 만료 전에 연장 (1,000원)",
  "점용료 — 매년 납부",
  "면적이 바뀌면 — 바꾼 날부터 7일 안에 다시 변경신고",
  "끝나면 — 원상회복",
];

/** 민원 예방 — 5.4판 §4-4 */
type MinwonShop = {
  name: string;
  house: { d: number; what: string; ref?: string };
  sdot?: { place: string; date: string; eve: string; night: string };
};
export const MINWON = minwon as unknown as {
  shops: Record<string, MinwonShop>;
  weather: { date: string; station: string; rows: { t: string; ta: number; ws: number; rn: string }[] };
};
export const minwonOf = (id: string): MinwonShop | null => MINWON.shops[id] ?? null;

export const COMPLAINTS: { what: string; n: string; todo: string; f: string }[] = [
  { what: "무신고·신고 면적 밖 영업", n: "3,693", todo: "신고한 면적 안에서만", f: "F-302" },
  { what: "심야 영업", n: "829", todo: "금지 시간 전에 정리", f: "F-709" },
  { what: "통행 방해", n: "378", todo: "골목 4m·보도 2.0m 비우기", f: "F-700·701" },
  { what: "생활소음", n: "373", todo: "22시부터 스피커·음악 끄기 (권장)", f: "F-840" },
  { what: "불법 도로점용", n: "299", todo: "점용허가 범위만 쓰기", f: "F-323" },
  { what: "쓰레기·악취", n: "190", todo: "영업 뒤 치우기 (권장 · 상생협약 청결 수칙)", f: "F-201" },
];

/** 매일 한 질문 (T-127 질문 은행 묶음 A) — 코드가 고른다. 매출액·손님 수·연락처는 묻지 않는다.
 *  시연: 첫 질문(A1)만. 답은 저장하지 않고 「내일 바뀔 한 줄」만 보여 준다. */
export const TODAY_Q = {
  q: "바깥 자리는 어디에 펴세요?",
  opts: [
    { k: "walk", label: "가게 앞 보도", next: "서류 칸이 「영업장 면적 변경신고 + 도로점용허가」로 정해져요" },
    { k: "own", label: "우리 땅·마당", next: "서류 칸이 「영업장 면적 변경신고 + 사용 권한 서류」로 정해져요" },
    { k: "up", label: "2층·옥상", next: "서류 칸에 「영업장 면적 변경신고 + 난간 확인」이 들어가요" },
    { k: "none", label: "안 펴요", next: "보고서가 서류 칸 대신 영업 참고 데이터부터 보여 줘요" },
    { k: "dk", label: "모르겠어요", next: "괜찮아요 — 14일 뒤에 다시 물어볼게요" },
  ],
} as const;

/** 요약 ③ — 가게 앞 예시 배치 테이블 수 (RoadFront 기본값과 같은 계산: 가로 6m · 테이블 1.2×0.7 · 통로 0.91 · 2인) */
const tablesCache = new Map<string, number | null>();
export function exampleTables(s: Shop): number | null {
  if (!tablesCache.has(s.id)) {
    const f = frontOf(s.lon, s.lat);
    let n: number | null = null;
    if (f) {
      const lay = layout({ W: f.width.med, L: 6, a: 1.2, b: 0.7, g: 0.91, seats: 2, share: true }, f.hydrants.map((h) => toUV(f, h)));
      n = lay.tables.filter((t) => t.ok).length;
    }
    tablesCache.set(s.id, n);
  }
  return tablesCache.get(s.id)!;
}

/** 「22:30」 → 「밤 10시 30분」 (사장님 화면 시간 표기, T-159 §7) */
export function korTime(hm: string): string {
  const [h, m] = hm.split(":").map(Number);
  const part = h >= 18 || h < 4 ? "밤" : h < 12 ? "아침" : "낮";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${part} ${h12}시${m ? ` ${m}분` : ""}`;
}
