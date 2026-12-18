# 야장 길잡이 본선 제출본 — requirements

> 범위: PRD v1(본선 제출본)의 F1~F9 전부 — 이미 만든 기능(회귀 테스트로 증명)과 새로 만들 기능.
> EARS 형식. 테스트 이름에 REQ ID 를 넣는다. 기능당 REQ ≤ 10 · 기능마다 범위 밖 1줄.
> 표기: [기존] = 이미 동작, 테스트만 붙인다 / [신규] = 이번에 만든다.

## A. 첫 화면 · 지도 — PRD F1 (S1)
- **REQ-A01** [기존] WHEN `/` 를 열면 THE SYSTEM SHALL 대표 가게(21C치킨)가 고른 상태로 확인서를 열고 지도를 그 가게 근처(줌 17.5 이상)로 보여 준다 (S1)
- **REQ-A02** [기존] THE SYSTEM SHALL 머리띠 아래 남은 화면 전체를 지도로 채운다 — 데스크톱 1440×900·휴대폰 390×844 모두 가로 스크롤이 없다 (S1)
- **REQ-A03** [기존] WHILE 지도 줌이 13 미만이면 THE SYSTEM SHALL 25개 구를 옥외영업 조례 유형 색으로 칠하고 범례에 조례 유형 4가지를 보인다 (S1)
- **REQ-A04** [기존] WHILE 지도 줌이 13 이상이면 THE SYSTEM SHALL 서울 일반·휴게음식점을 판정 색 점으로 보이고 범례에 판정 상태별 가게 수를 보인다 (S1)
- **REQ-A05** [기존] WHEN 가게 점을 누르면 THE SYSTEM SHALL 그 가게 확인서를 열고, 가게 땅 필지를 검은 선으로, 맞닿은 도로 필지를 파란 점선으로 강조한다 (S1, S2)
- **REQ-A06** [기존] WHEN 가게·역이 아닌 지도 빈 곳을 누르면 THE SYSTEM SHALL 확인서(또는 비교 화면)를 닫는다 (S1)
- **REQ-A07** [기존] THE SYSTEM SHALL 범례를 데스크톱에선 가게를 고르면 접고, 휴대폰에선 처음부터 접어 둔다. 「범례」를 누르면 펼친다 (S1)
- **REQ-A08** [신규] WHEN 「서울 전체 보기」 버튼을 누르면 THE SYSTEM SHALL 확인서를 닫고 서울 경계 전체가 화면에 들어오도록 지도를 옮긴다 (줌 13 미만, 구별 조례 색이 보임) (S1)
- **REQ-A10** [신규] WHEN 가게 점이 보이는 줌에서 지도를 누르면 THE SYSTEM SHALL 누른 곳 주변(PC 12px·터치 22px) 안에서 가장 가까운 가게의 확인서를 연다. 주변에 가게가 없으면 확인서를 닫는다 (S1)
- **REQ-A09** [기존] WHEN 지하철역 점을 누르면 THE SYSTEM SHALL 역 이름과 노선 칩을 말풍선으로 보인다 (공공데이터 지도에서) (S1)

범위 밖: 내 위치(GPS) 찾기, 길 찾기, 지도 회전.

## B. 가게 검색 — PRD F2 (S1)
- **REQ-B01** [기존] WHEN 검색칸에 글자를 넣으면 THE SYSTEM SHALL 서울 음식점·카페 중 이름이나 주소에 그 글자가 들어간 가게를 최대 20곳, 판정 색 점·이름·주소로 보인다 (S1)
- **REQ-B02** [기존] WHEN 검색 결과 하나를 고르면 THE SYSTEM SHALL 그 가게로 지도를 옮기고 확인서를 연다 (S1)
- **REQ-B03** [기존] IF `GET /api/search` 의 q 가 비었으면 THEN THE SYSTEM SHALL 빈 배열 `[]` 을 200 으로 돌려준다

범위 밖: 지번·좌표 검색, 오타 교정, 검색어 저장.

## C. 바탕지도 — PRD F3 (S1, S8)
- **REQ-C01** [기존] WHERE 브이월드 인증키가 설정돼 있으면 THE SYSTEM SHALL 「일반지도·항공사진·공공데이터 지도」 3가지 바탕지도 전환 버튼을 보이고 누른 바탕으로 바꾼다 (S1)
- **REQ-C02** [기존] IF 브이월드 타일 요청이 연달아 3번 실패하면 THEN THE SYSTEM SHALL 공공데이터 지도로 바꾸고 「브이월드 지도를 불러오지 못해 공공데이터 지도로 바꿨습니다」 안내를 보인다 (S1)
- **REQ-C03** [기존] IF 브이월드 인증키가 없으면 THEN THE SYSTEM SHALL 공공데이터 지도로 시작하고 브이월드 두 버튼을 누를 수 없게 한다 (S1)
- **REQ-C04** [기존] WHEN `/admin` 에서 기본 바탕지도를 저장하면 THE SYSTEM SHALL `/admin?saved=1` 로 303 이동(상대 경로 Location)하고 다음 `/` 접속부터 그 바탕으로 시작한다 (S8)
- **REQ-C05** [기존] IF `POST /api/settings` 의 basemap 값이 3가지 중 하나가 아니면 THEN THE SYSTEM SHALL 저장하지 않고 `/admin?err=1` 로 303 이동한다
- **REQ-C06** [신규] IF `/admin` 화면 또는 `POST /api/settings` 요청에 Cloudflare 헤더(`cf-connecting-ip`·`cf-ray`·`cdn-loop`)가 있으면(공개 도메인 경유) THEN THE SYSTEM SHALL 404 로 응답하고 저장하지 않는다. 운영(production)에서는 요청 Host 가 VPN(CGNAT, 첫 자리 100·둘째 자리 64~127) 대역 IP 또는 루프백이 아니어도 404 로 응답한다. 공개 화면 메뉴에 관리자 링크를 두지 않는다 (S8 — VPN 직접 접속 전용)

범위 밖: 카카오·네이버 지도, 사용자별 바탕 기억.

## D. 가게 확인서 (사장님) — PRD F4 (S2)
- **REQ-D01** [기존] WHEN 사장님 보기에서 가게를 고르면 THE SYSTEM SHALL 판정 줄(판정 색 점 + `seoulVerdict` 문장) · 가게 이름 · 근거 줄을 보인다. 금지 판정은 주홍색 줄이다 (S2)
- **REQ-D02** [기존] THE SYSTEM SHALL 판정이 금지면 「조례상」, 재량형이면 「재량」, 예고면 「예고」, 용도지역 미확인이면 「확인 필요」 도장을 보이고, 제한 없음·조례 없음이면 도장을 보이지 않는다 (S2)
- **REQ-D03** [기존] THE SYSTEM SHALL 소재지·지번·용도지역·조례 4줄 표를 보인다 (S2)
- **REQ-D04** [기존] THE SYSTEM SHALL 「바깥 자리 준비: 확인할 항목」 표에 ①조례 시간 ②영업장 면적 변경신고(정부24 검색 링크·식품위생법 시행규칙 제43조·인허가 등록 면적 참고) ③바깥 자리 땅 주인(가게 땅·맞닿은 도로·준비 서류 후보)을 체크칸과 함께 보이고, 체크칸을 누르면 그 줄에 완료 표시(취소선)를 한다 (S2)
- **REQ-D05** [신규] THE SYSTEM SHALL 확인할 항목에 ④상권 협약 줄을 더해 「협약 확인 필요 — 달빛야장 같은 상권 사업 구역이면 상생협약 내용을 구청 상권 담당에 확인」을 보인다 (S2)
- **REQ-D06** [신규] WHEN ②줄의 「바깥 자리 면적」 칸에 0 초과 999 이하 숫자(㎡, 소수 1자리)를 넣으면 THE SYSTEM SHALL 「인허가 등록 면적 X㎡ + 바깥 자리 Y㎡ = 합계 Z㎡ (참고)」를 보인다. 등록 면적이 없는 가게는 「바깥 자리 Y㎡ (등록 면적 정보 없음)」을 보인다 (S2)
- **REQ-D07** [신규] IF 바깥 자리 면적 칸 값이 비었거나 숫자가 아니거나 범위(0 초과 999 이하) 밖이면 THEN THE SYSTEM SHALL 합계를 보이지 않고 「0보다 크고 999 이하인 숫자(㎡)를 넣어 주세요」를 보인다. 입력값은 서버로 보내거나 저장하지 않는다 (S2)
- **REQ-D08** [기존] THE SYSTEM SHALL 확인서 끝에 「땅 구분은 확인의 출발점입니다 — 사용권한이나 점용허가를 증명하지 않습니다…」 고지를 항상 보인다 (S2)
- **REQ-D09** [기존] WHERE 고른 가게가 조문 상세가 있는 가게(남현동 대조 가게)이면 THE SYSTEM SHALL 「조문 원문 보기」 링크로 `/shop/{id}` 를 연다 (S2)
- **REQ-D10** [기존] THE SYSTEM SHALL 판정 문구 사전(`src/lib/seoul.ts`)과 화면 문구에 「영업 가능」「신고만 하면 됨」「민원 줄인다」「세계 최초」를 쓰지 않는다

범위 밖: 정부24 자동 입력·신고서 작성, 체크 상태·면적 저장, 가게별 실제 신고 여부 표시.

## E. 옆 가게 비교 — PRD F5 (S2, S3)
- **REQ-E01** [기존] WHERE 고른 가게에 비교 짝이 있고 보기가 사장님·구청이면 THE SYSTEM SHALL 「{거리}m 옆 가게와 비교」 버튼과, 지도 위 두 가게를 잇는 거리선·「{거리}m」 글자·두 가게 이름을 보인다 (S2)
- **REQ-E02** [기존] WHEN 비교 버튼을 누르면 THE SYSTEM SHALL 「{거리}m 사이, 규칙이 다릅니다」 비교 화면에 두 가게의 판정·용도지역·조문 링크를 나란히 보이고, 지도에 두 가게가 모두 들어오게 한다 (S3)
- **REQ-E03** [기존] WHEN 「… 확인서로 돌아가기」를 누르면 THE SYSTEM SHALL 원래 가게 확인서로 돌아간다 (S3)

범위 밖: 아무 두 가게나 골라 비교하기, 3곳 이상 비교.

## F. 보기 전환 (손님·구청) — PRD F6 (S2)
- **REQ-F01** [기존] THE SYSTEM SHALL 지도 위에 사장님·손님·구청 3칸 탭을 보이고 사장님을 기본으로 고른다 (S1)
- **REQ-F02** [기존] WHILE 손님 보기이면 THE SYSTEM SHALL 판정을 근거 없이 한 줄(`guestLine`)로 보이고, 도장·비교 버튼·확인할 항목·바탕 색 전환을 보이지 않으며, 소재지·업종 표를 보인다 (S2)
- **REQ-F03** [기존] WHILE 구청 보기이면 THE SYSTEM SHALL 가게 땅 표(소재지·지번·소유·용도지역·인허가 면적)와 맞닿은 도로 표, `/gu` 링크를 보인다 (S2)

범위 밖: 로그인·권한 구분, 역할별 별도 주소.

## G. 데이터 출처 — PRD F7 (S1, S4)
- **REQ-G01** [신규] THE SYSTEM SHALL 지도 화면에 「데이터 출처」 링크를 항상 보이고, 누르면 `/sources` 를 연다 (S1)
- **REQ-G02** [신규] WHEN `/sources` 를 열면 THE SYSTEM SHALL 데이터마다 이름·제공 기관·받는 방식·기준일(수집일)·쓰는 곳을 표로 보이고, 서울 열린데이터광장 데이터에는 「서울 열린데이터」 표시를 붙인다 (S4)
- **REQ-G03** [신규] THE SYSTEM SHALL `/sources` 에 영업 중 가게 수(전체), 지도에 연결한 수, 연결 못 한 수와 사유별 수(좌표 없음·필지 30m 밖)를 `seoul-shops-stats.json` 값 그대로 보인다 (S4)
- **REQ-G04** [신규] THE SYSTEM SHALL `/sources` 에 판정 상태별 가게 수와 판정 데이터 생성 시각(`fetched_at`)을 보인다 (S4)
- **REQ-G05** [신규] THE SYSTEM SHALL `/sources` 에 대표 사례 대조 결과(남현동 190곳 중 169곳 두 출처 일치 · 불일치 0 · 건축물대장 없음 21)를 「사례 검증」으로 보이고 「전체 정확도」라는 말을 쓰지 않는다 (S4)

범위 밖: 데이터 내려받기, 실시간 갱신 버튼.

## H. 구청 · 다른 자치구 · 가게 상세 (기존 화면 회귀) — PRD F8 (S5, S6, S7)
- **REQ-H01** [기존] WHEN `/gu` 를 열면 THE SYSTEM SHALL 200 으로 남현동 집계와 사당역 인파(실시간 실패 시 저장값과 그 기준 시각)를 보인다 (S5)
- **REQ-H02** [기존] WHEN `/gu/rules` 를 열면 THE SYSTEM SHALL 200 으로 중구 조례 원문과 규칙 초안 화면을 보인다 (S6)
- **REQ-H03** [기존] WHEN `/shop/{대표 가게 id}` 를 열면 THE SYSTEM SHALL 200 으로 판정과 근거 조문을 보인다 (S7)
- **REQ-H04** [기존] IF 없는 가게 id 로 `/shop/{id}` 를 열면 THEN THE SYSTEM SHALL 404 를 돌려준다
- **REQ-H05** [기존] IF `POST /api/checkin` 의 kind 가 start·end 가 아니면 THEN THE SYSTEM SHALL 400 을 돌려주고 저장하지 않는다

범위 밖: 구청 화면 신규 집계, 조례안 비교 화면, 서울 전체 구청 화면.

## I. 제출 준비 — PRD F9
- **REQ-I01** [기존] WHEN `GET /api/health` 를 부르면 THE SYSTEM SHALL `{"status":"ok"}` 와 배포 커밋 `sha` 를 200 으로 돌려준다
- **REQ-I02** [신규] THE SYSTEM SHALL README 에 지금 화면 경로 표(`/`·`/sources`·`/gu`·`/gu/rules`·`/admin`·`/shop/[id]`)와, 화면에 쓰는 모든 데이터의 출처·수집 기간 표(서울 전체 음식점 인허가·토지·건물·도로·역·조례 포함)를 둔다
- **REQ-I03** [신규] THE SYSTEM SHALL git 추적 파일에 `.env.example` 외의 `.env*` 파일과 API 키 형태 문자열을 두지 않는다
- **REQ-I04** [신규] THE SYSTEM SHALL git 추적 파일에 개발 PC 홈 폴더 경로·내부 드라이브 경로·내부 설계 메모 폴더(디자인 도구 작업 폴더)를 두지 않는다 (공개 전환 대비 — 검사 목록은 `tests/unit/s04-repo.test.ts`)
- **REQ-I05** [신규] THE SYSTEM SHALL 로그인 없이 처음 연 브라우저(쿠키·저장소 비움)에서 `/`·`/sources`·`/gu` 가 200 으로 열리고 대표 가게 확인서가 보인다
- **REQ-I06** [신규] THE SYSTEM SHALL 홈 화면에 추가(PWA)용 매니페스트(`/manifest.webmanifest` — 이름·standalone·시작 `/`·아이콘 192·512·maskable 512)와 애플 터치 아이콘을 제공한다. 오프라인 저장(서비스 워커)은 하지 않는다

범위 밖: 레포 공개 전환 실행(커밋 이력 정리 포함) — 제출 직전 수동 단계.

## 완료 정의 (final)
1. `./scripts/verify.sh` 전체 통과 · `node scripts/req-coverage.mjs` 48/48
2. 실데이터 시나리오: 개발 주소에서 `/` → 21C치킨 확인서 → 바깥 자리 면적 12 입력 → 합계 표시 → 21m 비교 → 돌아가기 → 서울 전체 보기 → 데이터 출처 → `/sources` 에 145,441곳 연결 수 표시
3. 운영 배포 후 `/api/health` 의 sha 가 main HEAD 와 같다
