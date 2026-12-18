// 데이터 출처 — /sources 화면·README 표·지도 출처 문구의 단일 소스 (CONSTITUTION §1)
// 기준일·수집일은 레포 안 근거로만 적는다: public/boundary/seoul-shops-stats.json(fetched_at),
// src/data/namhyeon.json(sources), data-pipeline/ 스크립트 주석·cache 파일, 원본 파일 이름(지휘자 확인 2026-12-18).
import { SEOUL_STATUS, type SeoulStatus } from "./seoul";

export type Source = {
  id: string;
  name: string;
  org: string;
  /** 받는 방식 */
  method: string;
  /** 기준일·수집일 */
  at: string;
  /** 쓰는 곳 */
  usedFor: string;
  /** 서울 열린데이터광장 데이터인가 */
  seoulOpenData: boolean;
  url?: string;
};

const SEOUL = "서울특별시 (서울 열린데이터광장)";

export const SOURCES: Source[] = [
  { id: "LOCALDATA_072404", name: "일반음식점 인허가 정보 (LOCALDATA_072404)", org: SEOUL, method: "Open API — 서울 전체 받기",
    at: "2026-12-18 01:46 수집", usedFor: "지도 가게 점 · 판정 출발점", seoulOpenData: true,
    url: "https://data.seoul.go.kr/dataList/OA-16094/S/1/datasetView.do" },
  { id: "LOCALDATA_072405", name: "휴게음식점 인허가 정보 (LOCALDATA_072405)", org: SEOUL, method: "Open API — 서울 전체 받기",
    at: "2026-12-18 01:46 수집", usedFor: "지도 가게 점 · 판정 출발점", seoulOpenData: true,
    url: "https://data.seoul.go.kr/dataList/OA-16095/S/1/datasetView.do" },
  { id: "citydata_sadang", name: "실시간 도시데이터 — 인구 「사당역」(POI029)", org: SEOUL, method: "Open API — 화면 열 때 조회(5분 보관), 실패하면 저장값",
    at: "실시간 · 저장값 2026-12-07 22:10 기준", usedFor: "구청 화면 사당역 인파", seoulOpenData: true,
    url: "https://data.seoul.go.kr/dataList/OA-21778/A/1/datasetView.do" },
  { id: "spop_dong", name: "행정동별 서울생활인구(내국인) — 관악구 남현동", org: SEOUL, method: "Open API",
    at: "2026-07-31 기준 · 2026-12-07 수집", usedFor: "구청 화면 시간대별 인구", seoulOpenData: true,
    url: "https://data.seoul.go.kr/dataList/OA-14991/S/1/datasetView.do" },
  { id: "subway_master", name: "서울시 역사마스터 정보 (subwayStationMaster)", org: SEOUL, method: "Open API",
    at: "2026-12-18 수집", usedFor: "지도 지하철역 위치", seoulOpenData: true },
  { id: "subway_line", name: "노선별 지하철역 정보 (SearchSTNBySubwayLineInfo)", org: SEOUL, method: "Open API",
    at: "2026-12-18 수집", usedFor: "지도 지하철역 노선 표시", seoulOpenData: true },
  { id: "landuse", name: "토지이용계획정보 (용도지역)", org: "국토교통부 (브이월드 공간정보 다운로드)", method: "파일 내려받기 (CSV)",
    at: "2026-12-09 기준", usedFor: "가게 자리 용도지역 — 판정 기준 · 지도 용도지역 색", seoulOpenData: false,
    url: "https://www.vworld.kr/dtmk/dtmk_ntads_s002.do?svcCde=NA&dsId=14" },
  { id: "land_owner", name: "토지소유공간정보 (필지 경계·지목·소유 구분)", org: "국토교통부 (브이월드 공간정보 다운로드)", method: "파일 내려받기 (SHP)",
    at: "2026-10-27 기준", usedFor: "땅 주인 구분 · 가게 앞 땅과 맞닿은 도로", seoulOpenData: false,
    url: "https://www.vworld.kr/dtmk/dtmk_ntads_s002.do?svcCde=NA&dsId=12" },
  { id: "gis_building", name: "GIS건물통합정보", org: "국토교통부 (브이월드 공간정보 다운로드)", method: "파일 내려받기 (SHP)",
    at: "2026-12-09 기준", usedFor: "지도 건물", seoulOpenData: false },
  { id: "building_ledger", name: "건축물대장 지역지구구역 (getBrJijiguInfo)", org: "국토교통부 (공공데이터포털)", method: "Open API",
    at: "남현동 2026-12-07 · 중구 예시 2026-12-17 수집", usedFor: "용도지역 대조 (사례 검증)", seoulOpenData: false,
    url: "https://www.data.go.kr/data/15134735/openapi.do" },
  { id: "mois_restaurant", name: "행정안전부_식품_일반음식점 조회서비스", org: "행정안전부 (공공데이터포털)", method: "Open API",
    at: "중구 예시 2026-12-17 19:49 수집", usedFor: "조례 → 규칙 변환 시험 — 중구 예시 가게", seoulOpenData: false,
    url: "https://www.data.go.kr/data/15154916/openapi.do" },
  { id: "road", name: "도로명주소 도로구간", org: "행정안전부", method: "파일 내려받기 (SHP)",
    at: "2026-12월분 기준", usedFor: "지도 도로 이름·선", seoulOpenData: false },
  { id: "ordinance", name: "자치법규 — 구별 식품접객업 옥외영업 조례", org: "법제처 (국가법령정보센터)", method: "자치법규 검색 · Open API(조례 원문)",
    at: "2026-12-17 확인 (서울 25개 구) · 가게가 속한 구 조례 기준", usedFor: "구별 조례 유형 · 판정 시간 · 근거 조문", seoulOpenData: false },
  { id: "food_sanitation_rule", name: "식품위생법 시행규칙 (2026-09-01 시행)", org: "법제처 (국가법령정보센터)", method: "Open API (법령 원문)",
    at: "2026-12-07 수집", usedFor: "옥외영업 관련 조문 (제42조①13호·제43조①2호)", seoulOpenData: false,
    url: "https://www.law.go.kr/법령/식품위생법시행규칙" },
  { id: "seongdong_notice", name: "성동구 식품접객업 옥외영업 조례 제정 입법예고", org: "성동구", method: "입법예고 공고 확인",
    at: "2026-12-17 입법예고 (의견 2027-01-06까지)", usedFor: "성동구 「조례 제정 예고 중」 판정", seoulOpenData: false },
  { id: "form41", name: "식품 영업신고사항 변경신고서 (식품위생법 시행규칙 별지 제41호)", org: "법제처 (국가법령정보센터)", method: "서식 파일 내려받아 그대로 제공",
    at: "2026-09-01 개정 서식 · 2026-12-18 수집", usedFor: "확인서 ② 「신고서 서식 받기」", seoulOpenData: false,
    url: "https://www.law.go.kr/LSW/flDownload.do?flSeq=168927437" },
  { id: "form24", name: "도로점용허가 신청서 (도로법 시행규칙 별지 제24호)", org: "법제처 (국가법령정보센터)", method: "서식 파일 내려받아 그대로 제공",
    at: "2022-11-17 개정 서식 · 2026-12-18 수집", usedFor: "확인서 ③ 「도로점용허가 신청서」", seoulOpenData: false,
    url: "https://www.law.go.kr/LSW/flDownload.do?flSeq=169321545" },
  { id: "gwanak_land", name: "토지 사용계약서 견본 (식품접객업소의 옥외영업 신고 민원편람)", org: "관악구", method: "민원편람 첨부 파일 그대로 제공",
    at: "2026-12-18 수집 · 연락처 위생과 02-879-7255", usedFor: "확인서 ③ 「견본 토지 사용계약서」 · 담당 전화", seoulOpenData: false,
    url: "https://www.gwanak.go.kr/site/gwanak/ex/civilManual/CivilManualFView.do?caIdx=CA00000673" },
  { id: "daldbit", name: "서울 달빛야장 1기 6곳 (상권 위치)", org: "서울특별시 (보도자료)", method: "보도자료·상권 자료로 거리 구간을 그림",
    at: "2026-09 선정 발표 기준", usedFor: "지도의 달빛야장 6곳 표시 — 위치는 대략, 구역 경계 아님", seoulOpenData: false,
    url: "https://www.seoul.go.kr/news/news_report.do?nttNo=468362" },
  { id: "upis_road", name: "도시계획시설(도로) 도형 (UPIS_C_UQ151)", org: SEOUL, method: "파일 내려받기 (SHP) — 서비스 범위만 잘라 넣음",
    at: "2026-09 판", usedFor: "가게 화면 「가게 앞 바깥 자리」 — 도로 모양·가게 앞 도로 폭(도시계획 도로 기준)", seoulOpenData: true,
    url: "https://data.seoul.go.kr/dataList/OA-21134/S/1/datasetView.do" },
  { id: "fire_hydrant", name: "소방용수시설 위치", org: SEOUL, method: "파일 내려받기 (CSV) — 서비스 범위만 잘라 넣음",
    at: "2025-12-31 기준", usedFor: "가게 앞 바깥 자리 그림의 소화전 「구청 확인」 음영", seoulOpenData: true,
    url: "https://data.seoul.go.kr/dataList/OA-21306/S/1/datasetView.do" },
  // ── 5.4판 사전 점검표·민원 예방·합법 패키지 (T-160 W5) ──
  { id: "checklist_form", name: "옥외영업 사전확인 체크리스트 (서울 공통 양식 — 도봉·동작 옥외영업 안내 첨부)", org: "도봉구·동작구", method: "구청 안내 첨부 양식 확인",
    at: "2026-12-19 확인 (F-900)", usedFor: "사전 점검표 항목 구성", seoulOpenData: false },
  { id: "rule_annex17", name: "식품위생법 시행규칙 별표 17 7호 도목 (건물 밖 영업장 조리 제한)", org: "법제처 (국가법령정보센터)", method: "법령 원문 확인",
    at: "2026-09-01 시행 · 2026-12-19 확인 (F-908)", usedFor: "사전 점검표 「바깥 조리」", seoulOpenData: false,
    url: "https://www.law.go.kr/법령/식품위생법시행규칙" },
  { id: "noise_rule", name: "소음·진동관리법 시행규칙 제20조②4호·별표 8 (생활소음 규제기준)", org: "법제처 (국가법령정보센터)", method: "법령 원문 확인",
    at: "2026-12-19 확인 (F-840·605)", usedFor: "민원 예방 「소음 기준」", seoulOpenData: false,
    url: "https://www.law.go.kr/법령/소음ㆍ진동관리법시행규칙" },
  { id: "complaint_stats", name: "서울시 옥외영업 민원 유형별 건수 (2025, 의원실 입수 서울시 자료 — 언론 보도)", org: "서울특별시 (언론 보도 인용)", method: "보도 기사 확인 (2차 자료)",
    at: "2025년 기준 (F-153)", usedFor: "민원 예방 「자주 들어오는 민원」", seoulOpenData: false },
  { id: "bld_title", name: "건축물대장 표제부·층별개요 (건축HUB 건축물대장정보 서비스)", org: "국토교통부 (공공데이터포털)", method: "Open API",
    at: "2026-12-19 조회 (F-912)", usedFor: "사전 점검표 층·주차 대수·면적 · 가장 가까운 주택", seoulOpenData: false,
    url: "https://www.data.go.kr/data/15134735/openapi.do" },
  { id: "road_permit", name: "도로법 제61조·시행령 제54조 · 시행규칙 별지 제24호 (도로점용허가)", org: "법제처 (국가법령정보센터)", method: "법령·서식 원문 확인",
    at: "2026-12-19 확인 (F-323·836)", usedFor: "사전 점검표 「도로」 · 합법 패키지 도로점용 허가 · 참고 도면", seoulOpenData: false,
    url: "https://www.law.go.kr/법령/도로법" },
  { id: "sdot", name: "S-DoT 도시데이터 센서 (소음·기온) 과거 측정값", org: SEOUL, method: "파일 내려받기 (주간 CSV)",
    at: "예시 2026-05-16(토) (F-842)", usedFor: "민원 예방·영업 참고 데이터 「골목 평소 소리」 (법정 측정 아님)", seoulOpenData: true,
    url: "https://data.seoul.go.kr/dataList/OA-15969/S/1/datasetView.do" },
  { id: "asos", name: "종관기상관측(ASOS) 시간자료 — 서울", org: "기상청 (기상자료개방포털)", method: "Open API",
    at: "예시 2026-05-16(토) (F-844)", usedFor: "영업 참고 데이터 「날씨」", seoulOpenData: false,
    url: "https://data.kma.go.kr/data/grnd/selectAsosRltmList.do?pgmNo=36" },
  { id: "vworld_base", name: "브이월드 배경지도 (일반·항공사진)", org: "국토교통부 (브이월드)", method: "WMTS — 지도 볼 때 받음",
    at: "실시간", usedFor: "바탕지도", seoulOpenData: false },
];

/** 사례 검증 — 관악구 남현동 가게의 용도지역을 두 출처(토지이용계획·건축물대장)로 대조한 결과.
 *  출처: data-pipeline 대조 산출 (src/data/namhyeon.json crosscheck, 2026-12-18). 한 동네 사례일 뿐 서울 전체 수치가 아니다. */
export const CASE_CHECK = {
  area: "관악구 남현동",
  total: 190,
  match: 169,
  mismatch: 0,
  noLedger: 21,
  compared: ["토지이용계획", "건축물대장"] as const,
};

/** public/boundary/seoul-shops-stats.json 모양 (data-pipeline/build_seoul_shops.py 가 만든다) */
export type ShopStats = {
  fetched_at: string;
  services: Record<string, { kind: string; url?: string; api_total: number; received: number; open: number }>;
  mapped: number;
  missing: Record<string, number>;
  total: Record<string, number>;
  by_gu?: unknown;
  ordinances?: unknown;
};

export const MISSING_REASONS = ["좌표 없음", "필지 30m 밖"] as const;

/** 영업 중 가게 수 — 전체 = 지도에 연결 + 연결 못 함 */
export function shopCounts(s: ShopStats) {
  const reasons = MISSING_REASONS.map((r) => [r, s.missing[r] ?? 0] as [string, number]);
  const missing = Object.values(s.missing).reduce((a, n) => a + n, 0);
  return { total: s.mapped + missing, mapped: s.mapped, missing, reasons };
}

/** 판정 상태별 가게 수 — SEOUL_STATUS 순서, 판정 데이터에 있는 상태만 (가게 종류 k:… 칸은 뺀다) */
export function statusCounts(s: ShopStats) {
  return (Object.keys(SEOUL_STATUS) as SeoulStatus[])
    .filter((st) => typeof s.total[st] === "number")
    .map((st) => ({ st, label: SEOUL_STATUS[st].label, color: SEOUL_STATUS[st].color, n: s.total[st] }));
}

/** 천 단위 쉼표 */
export function num(n: number) {
  return n.toLocaleString("en-US");
}
