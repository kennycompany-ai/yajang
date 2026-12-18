// 확인서 버튼용 공식 서식·안내 링크·담당 전화 — 단일 출처 (기획 T-77 조사: 본선/기획/T77-조사/공식서식_연락처.md, 2026-12-18 직접 확인)
// 서식 원본은 public/forms/ 에 그대로 둔다(내려받기). 출처 URL 은 /sources 에도 적는다.
export const GWANAK = "11620";

export const FORMS = {
  change41: {
    name: "식품 영업신고사항 변경신고서 (별지 제41호)",
    hwp: "/forms/byeolji41-food-change.hwp", pdf: "/forms/byeolji41-food-change.pdf",
    src: "https://www.law.go.kr/LSW/flDownload.do?flSeq=168927437",
  },
  road24: {
    name: "도로점용허가 신청서 (별지 제24호)",
    hwp: "/forms/byeolji24-road-use.hwp", pdf: "/forms/byeolji24-road-use.pdf",
    src: "https://www.law.go.kr/LSW/flDownload.do?flSeq=169321545",
  },
  landContract: {
    name: "토지 사용계약서 견본 (관악구 민원편람)",
    hwp: "/forms/gwanak-land-use-contract-sample.hwp",
    src: "https://www.gwanak.go.kr/cmm/fms/FileDown.do?atchFileId=FILE_000000000126020&streFileNm=Cal_202307040343029280&fileSn=0",
  },
} as const;

export const LINKS = {
  /** 정부24 「식품관련영업 신고사항 변경신고」 민원 페이지 (온라인 신청 가능 — Kenny 직접 확인 2026-12-18) */
  gov24Change: "https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=14600000022",
  gwanakOutdoor: "https://www.gwanak.go.kr/site/gwanak/ex/civilManual/CivilManualFView.do?caIdx=CA00000673",
  gwanakRoadOnline: "https://road.gwanak.go.kr",
  gov24Road: "https://www.gov.kr/mw/AA020InfoCappView.do?CappBizCD=15000000209",
  /** 서울시 보도자료 2026-12 — 3개 상권 상생협약 체결(사당오락달빛야장 포함) */
  seoulPact: "https://www.seoul.go.kr/news/news_report.do?nttNo=472184",
} as const;

export type Tel = { dept: string; num: string };
export const TEL = {
  hygiene: { dept: "관악구 위생과", num: "02-879-7255" },          // 민원편람 「식품접객업소의 옥외영업 신고」 담당연락처
  roadNamhyeon: { dept: "관악구 도시관리과", num: "02-879-6726" }, // 업무분장 도로점용(남현)
  road: { dept: "관악구 도시관리과", num: "02-879-6703" },         // 도로점용허가 안내 대표
  commerce: { dept: "관악구 지역상권활성화과", num: "02-879-5740" }, // 부서안내 과장
} satisfies Record<string, Tel>;

export const telHref = (t: Tel) => `tel:${t.num.replace(/-/g, "")}`;
