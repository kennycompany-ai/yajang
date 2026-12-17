---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/components/BigMap.tsx"]
---

# Surface brief — 메인 지도 화면 (/)

Mode: operate. 1순위 사장님 휴대폰, 2순위 구청 공무원 PC, 심사위원·참가자 5초 이해. 손님 보조.
Job: 가게를 찾아 → 조례상 시간 규칙 · 바깥 자리 땅 주인 · 신고 항목을 한 장에서 확인.
Constraints: 큰 지도가 화면 전체, 가게 점 색(판정 색) 유지, 「확인 출발점, 증명 아님」 문구 유지.
Comp: _tmp_codex/out/c466-design/comp-A.png (지적도·확인서형, Kenny 선택 2026-12-18).

## Direction contract
THESIS: 지도 앱이 아니라 「구청 서류 한 장」. 둥근 카드·그림자 떠 있는 패널이라는 지도 앱 기본형을 거부하고, 도면 위에 확인서가 놓인 모습으로 만든다.
OWN-WORLD: 도면 종이색(#F4F2EC) 바탕, 먹색(#1C1D1F) 1px 괘선, 모서리 둥글기 0, 그림자 대신 테두리. 주목색은 인주 주홍(#C8341E) 하나 — 판정 줄과 기울어진 원형 도장. 모서리 십자 맞춤표. Pretendard, 숫자는 고정폭.
STORY: 「이 자리는 조례상 밤 11시부터 바깥 영업 금지」를 도장처럼 먼저 보고, 표로 근거(소재지·용도지역·조례)를 읽고, 확인할 항목 3칸을 체크한다. 21m 옆 가게와 비교로 규칙이 자리마다 다름을 납득한다.
FIRST VIEWPORT: 상단 제목칸(굵은 「야장 길잡이」+ 괘선 검색칸 + 3칸 역할 탭, 선택=먹색 채움). 나머지 전체가 도면 지도. PC는 오른쪽 확인서(400px), 휴대폰은 아래 확인서 시트(≤58vh). 주 행동 = 「21m 옆 가게와 비교」 괘선 버튼.
FORM: 도면·확인서(technical document sheet), concept-seed 순위 4번, seed key eacedf61.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
