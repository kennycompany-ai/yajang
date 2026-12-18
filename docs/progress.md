# progress — 슬라이스 인계 로그

> **append only.** 슬라이스 종료마다 맨 아래에 `## YYYY-MM-DD — S-xx 제목` 으로 추가. 기존 항목 수정 금지.
> 형식: 한 일 · 함정 · 다음. 리뷰 반영은 해당 항목 아래 `- 리뷰 반영(S-xx): …` 줄로.
> 새 세션은 CONSTITUTION → 이 파일 최근 3항목 → `git log -5` → features.json 순으로 읽는다.

## 2026-12-18 — S-00 테스트 하네스

**한 일**
- 기존 앱(본선 기능 대부분 구현됨)에 하네스 추가: Vitest 5.1.2 · @playwright/test 1.66.0 (정확한 버전 고정)
- 하네스: CONSTITUTION · features.json(S-00~S-04) · specs/final/ (REQ 48) · verify.sh(필수 typecheck unit e2e, e2e 대역 4600) · req-coverage.mjs
- e2e 서버는 Playwright webServer 가 `next dev` 로 직접 띄움 — `.next-e2e`(설정 파일 포함) 을 따로 써서 개발 컨테이너와 안 겹침

**함정**
- `.env` 의 DATABASE_URL 호스트가 compose 이름(`db`)이라 호스트에서 못 붙는다 → playwright.config 가 `127.0.0.1:DEV_DB_PORT` 로 바꿔 넘긴다
- `next lint` 는 eslint 설정이 없어 대화형 설정을 띄운다 → lint 스크립트 제거(필수 단계 아님)
- 개발 컨테이너(root)가 만든 `next-env.d.ts`·`var/` 는 호스트에서 쓸 수 없다 → next-env.d.ts 는 지우고 호스트가 다시 만들게, e2e 설정 파일은 `.next-e2e/` 안에

- 게이트 자기검증: unit 실패 주입 → exit 1(× GATE fail) · e2e 실패 주입 → exit 1(✘ @GATE fail) · 제거 후 녹색 (실행: typecheck unit e2e)

**다음**: S-01 기존 기능 회귀 테스트
- 보강(S-00, 2026-12-18): verify-bg 스냅샷에는 gitignore 인 `basemap/`(지도 타일·검색 색인)이 없어 지도 e2e 25개가 실패 → verify.sh 가 e2e 전에 `.env` 의 `BASEMAP_SRC` 를 `basemap` 으로 링크한다

## 2026-12-18 — S-01 기존 기능 회귀 테스트

**한 일**
- [기존] REQ 35개 전부 테스트: unit 2파일(C03·D10·D01 문장) · e2e 6파일 35개(`tests/e2e/s01-*.spec.ts`, 도우미 `s01-helpers.ts`)
- `src/lib/basemap.ts` 신규 — `initialBase(key, def)`·`baseDisabled(b, key)`. BigMap 은 시작 바탕·버튼 비활성에 이 함수를 쓴다
- BigMap 에 테스트용 조회 핸들 `window.__bm = { map, ready }` (지도 load 때, `NODE_ENV !== "production"` 에서만)
- 먼저 실패 확인: unit(C03·D10)·e2e(A01·A02 휴대폰·B03·C05·D03·E02·F01·H04·I01) 기대값을 일부러 틀려 실패 확인 후 되돌림
- 고친 결함 없음

**함정**
- 지도 클릭은 `__bm.map.project` 로 화면 좌표를 구하되, 제목칸·범례·확인서에 가린 자리를 피해야 한다 → 도우미가 `elementFromPoint === canvas` 로 거른다
- 판정별 가게는 `basemap/shops-index.json` 에서 첫 행을 골라 `이름+주소`(공백 제거)로 검색해 고른다. 색인에 limit22 가게는 없다(도장 「조례상」은 limit23 으로만 확인)
- 브이월드 타일은 테스트에서 `page.route` 로 1px PNG(C01·C04) 또는 500(C02)으로 대신 — 실제 서버 상태와 무관
- `s01-basemap.spec.ts` 는 설정 파일을 바꾸므로 serial, 앞뒤로 vworld 로 되돌린다
- `/gu/rules` 에 「옥외영업 가능 여부(…)는 별도 확인」 문구가 있어 「영업 가능」 부분 문자열이 걸린다 — D10 검사 범위(seoul.ts·BigMap.tsx) 밖이라 그대로 둠, 지휘자 판단 필요

**다음**: S-02 확인서 신규 (서울 전체 보기 · 상권 협약 · 바깥 면적 입력 · 데이터 출처 링크)
- 리뷰 반영(S-01): D10 검사 범위를 src/app·src/components 전체(.ts/.tsx, 주석 포함)+seoul.ts 로 넓히고 `/gu/rules` 「옥외영업 가능 여부」→「옥외영업을 할 수 있는지」(다른 파일 추가 위반 없음) · 도장 매핑을 `seoul.ts` `sealOf` 로 옮기고 BigMap 이 사용, unit 으로 7상태(limit22 포함) · H01 저장값 경로를 `sadangNow` unit(fetch 실패·빈 응답·키 없음·정상)으로 · A03 gu-type 색 = 코드→조례 유형→ORD_TYPE 색(관악구 auto·노원구 disc) 검사 · B01 점 색 = /api/search st 의 SEOUL_STATUS 색 · .gitignore `basemap/*` 두 줄 → `/basemap`(worktree 링크 포함) · design §9 편차 3행. 새 갭: 조례 없는 20개 구는 지도에서 투명(범례 「조례 없음」 색 #ebe8e1 과 다름) — features.json gaps
- 리뷰 반영(S-01): A07 범례 경합 — 「범례」 클릭의 toggle 이벤트가 가게 선택 효과보다 늦게 처리되면 state 는 이미 false 라 React 가 DOM `open` 을 안 지워 열린 채 남음(전체 검증 부하에서 발생). BigMap 이 선택 시 `<details>` DOM 도 직접 닫도록 최소 수정(legendRef) + toggle 을 늦춰 재현하는 A07 회귀 테스트 추가(수정 전 실패 확인)

## 2026-12-18 — S-03 데이터 출처 페이지 /sources

**한 일**
- `src/lib/sources.ts` 신규 — 출처 14개(`SOURCES`: 이름·기관·받는 방식·기준일·쓰는 곳·서울 열린데이터 여부)·사례 검증 수치(`CASE_CHECK` 190/169/0/21)·`shopCounts`·`statusCounts`·`num`. /sources·README(S-04)의 단일 소스
- `/sources` SSR(force-dynamic, `public/boundary/seoul-shops-stats.json` 을 서버에서 읽음): 가게 수(전체 157,269 = 연결 145,441 + 미연결 11,828[좌표 없음 11,827 · 필지 30m 밖 1]) · 판정 상태별 수(+ 생성 시각) · 사례 검증 · 출처 표(휴대폰은 줄마다 세로로 쌓음) · 「지도로 돌아가기」. 스타일은 `page.module.css`(globals.css 무수정)
- 테스트: unit 8개(`tests/unit/s03-sources.test.ts`) · e2e 5개(`tests/e2e/s03-sources.spec.ts`). 먼저 실패 확인(unit 모듈 없음, e2e 5개 404)
- 스크린샷 `docs/screens/S-03-desktop.png`·`S-03-mobile.png` — `SCREENS=1` 일 때만 e2e 가 저장

**함정**
- stats `total` 에는 판정 상태 칸과 가게 종류 칸(`k:일반음식점` 등)이 섞여 있다 → `statusCounts` 가 SEOUL_STATUS 키만 고른다(합 = mapped). limit22 는 stats 에 없어 표에 안 나온다
- 기준일 근거를 못 찾은 4개(역사마스터·노선별 역·GIS건물통합정보·도로명주소 도로구간)는 `at: ""` → 화면 「—」. 지휘자가 채울 것

**다음**: S-04 README 데이터 표를 `SOURCES` 에서 만들기
- 리뷰 반영(S-03): 기준일 4칸 채움(역사마스터·노선별 역 2026-12-18 수집 · GIS건물통합정보 2026-12-09 기준 · 도로구간 2026-12월분 기준, 지휘자 원본 확인) · 식품위생법 시행규칙 행 추가(README 와 맞춤, 출처 15개) · 테스트 보강 — unit 모든 행 기준일 비어 있지 않음, e2e 행마다 받는 방식·기준일 칸이 비어 있지 않고 「—」 아님(수정 전 실패 확인) · design §9 편차 2행(판정 표는 stats 에 있는 상태만 · SCREENS=1 스크린샷)

## 2026-12-18 — S-02 확인서 신규 (서울 전체 보기 · 상권 협약 · 바깥 면적 · 데이터 출처 링크)

**한 일**
- 제목칸 맨 아래 줄(`.bm-tools`)에 「서울 전체 보기」 버튼 + 「데이터 출처」 링크(`/sources`) — 범례가 접혀도, 휴대폰에서 확인서가 열려도 보임 (A08·G01)
- 확인할 항목 표 ④상권 협약 줄(체크칸 포함) (D05)
- ②줄 「바깥 자리 면적」 입력칸(`inputmode="decimal"`) — 계산·검증은 `src/lib/area.ts`(`parseArea`·`areaLine`·`AREA_HINT`, 순수 함수), 가게가 바뀌면 비움, 빈 칸도 안내 문구 표시(D07 원문 「비었거나」) (D06·D07)
- A03 갭 처리: `gu-type` 표현식 기본값 투명 → `ORD_TYPE.none.color` — 25개 구 모두 조례 유형 색. s01-map A03 테스트에 「조례 없음」 20개 구 = 기본값 = 범례 색 검사 추가
- 테스트: unit `s02-area.test.ts` 5개(D06·D07) · e2e `s02-card.spec.ts` 7개(A08 데스크톱·휴대폰, G01 데스크톱·휴대폰, D05, D06, D07). 구현 전 전부 실패 확인

**함정**
- 휴대폰에서 fitBounds 가 서울을 다 못 담았다: ① 가게 고를 때 easeTo 로 남은 지도 여백(padding)이 fitBounds 여백에 더해짐 → 여백을 지우고 `cameraForBounds` 로 계산해 easeTo ② `maxBounds` 위아래 폭(37.28~37.85)이 세로 화면보다 좁아 줌이 강제로 올라감 → `maxBounds` 를 [[126.40, 37.15], [127.55, 38.0]] 로, `minZoom` 9.5 → 9 (서울 밖은 mask 가 덮음)
- 등록 면적 없는 가게는 드물다 — e2e 는 성수돈가스(`3030000-101-2024-00366`, 원자료 FACILTOTSCP 빈 값)를 검색으로 고르고 fa 가 비었음을 먼저 확인
- 요구사항 변경으로 기대값이 바뀐 테스트 교체: s01-card D04 `toHaveCount(3)` → 4 (D05 가 ④줄을 더함, CONSTITUTION §2-1 예외)

**다음**: S-03 데이터 출처 페이지 `/sources` (이 슬라이스 링크의 대상)
- 리뷰 반영(S-02): develop(S-03 병합) 위로 rebase · design §9 에 S-02 편차 5행(지도 범위·최소 줌 / 서울 전체 보기 = 여백 초기화+cameraForBounds+easeTo·줌 상한 12 / `.bm-tools` 위치 / owns 밖 테스트 2개 / D06 문구 정정) · requirements REQ-D06 「1~999 사이」→「0 초과 999 이하」 · G01 e2e 가 /sources 응답 200 + h1 「데이터 출처」까지 확인 · 성수돈가스 전제 실패 메시지에 「데이터 갱신 탓」 명시 · D07 unit 의 소스 글자 검사는 남겨 두지만 약한 검사이고, 「서버로 안 보냄·저장 안 함」의 실제 보장은 e2e(D07: 요청·localStorage·sessionStorage·cookie 검사) · features.json S-01 gaps 에서 A03 삭제(해소), S-02 passes true

## 2026-12-18 — S-04 제출 준비 (README · 비밀·내부 경로 점검 · 로그인 없이 열기)

**한 일**
- README 새로 씀: 화면 경로 표 6개 · 데이터 출처 표(`src/lib/sources.ts` 그대로, 16행) · 판정 방식 요약 · 실행(환경변수 이름만) · 라이선스(Pretendard OFL) · 「확인 출발점, 증명 아님」
- `sources.ts` 에 「행정안전부_식품_일반음식점 조회서비스」 행 추가 — `/gu/rules` 중구 예시 가게가 쓰는 데이터인데 목록에 없었음(출처 16개)
- 비밀·내부 경로 정리: 디자인 도구 메모 폴더 추적 해제 + gitignore(로컬 파일 유지) · `.env.production.example` → `docs/deploy/env.production.example`(배포 폴더 예시 `/srv/myproject`) · setup.sh 배포 경로 기본값 `${HOME}/…` · data-pipeline 키 읽기를 `data-pipeline/keys.py`(`api_key`: 환경변수 → `DATA_ENV_FILE`, 기본 `.env`)로 통일 · `.env.example` 에 `OPENDATA_API_KEY`·`BASEMAP_SRC` 이름 · requirements REQ-I04 문구 일반화
- 테스트: unit `s04-repo.test.ts` 9개(I02×4 · I03×3 · I04×2) · e2e `s04-open.spec.ts` 1개(I05). unit 은 구현 전 7개 실패 확인, 키 모양 검사는 가짜 키 파일을 잠시 추적시켜 걸리는 것 확인, e2e 는 기대값을 일부러 틀려 실패 확인 후 되돌림

**함정**
- 추적 파일 검사는 `git ls-files` 기준 — 새 파일은 `git add` 해야 검사 대상이 된다(커밋 전 검증 때 주의)
- 「키 근처 긴 덩어리」 규칙은 URL 경로(`/json/subwayStationMaster/1/1000/`)에 오탐 → 덩어리에 `/` 불가 + 숫자·글자 섞임 조건
- `.env` 실제 키 값이 추적 파일에 있는지도 대조(.env 없으면 그 대조만 건너뜀)
- git 이력: `.env` 커밋·실제 키 값은 없음. 개발 PC 경로는 과거 커밋 5개에, 디자인 도구 메모 폴더도 이력에 남아 있음 → 공개 전 이력 정리(범위 밖)

**다음**: 리뷰 → passes true. 공개 전환 시 이력 정리
- 리뷰 반영(S-04): 편차 5행 design §9 · 보안 MEDIUM — `isBasemap` 을 `Object.hasOwn` 으로(`__proto__`·`toString`·`constructor` 거부, 파일 값도 아는 칸만 재검사) · `POST /api/settings` 같은 출처 확인(Origin, 없으면 Referer 의 host ≠ 요청 Host(x-forwarded-host 우선) → 403, 둘 다 없으면 허용) — unit `s04-settings.test.ts` 6개(REQ-C05, 수정 전 5개 실패 확인) · 보안 LOW — 내부 개발 도메인·VPN 주소를 setup.sh 환경변수(`DEV_DOMAIN`·`VPN_BIND_ADDR`, `.env.example` 이름만)·자리표시로, docker-compose.yml·CONSTITUTION 표기 일반화 · I02 검사 양방향(README 표 ↔ SOURCES, 쓰는 곳·링크까지) · I04 검사에 리눅스·맥 사람 홈 폴더 경로 일반형·홈 아래 설정 폴더·내부 도메인·VPN 대역 추가(가짜 파일 주입으로 걸림 확인). 함정: 운영에서 프록시가 Host 를 바꾸면 설정 저장이 403 — 배포 후 /gu/settings 저장 한 번 확인할 것

## 2026-12-18 운영 후 개선 (본선 당일, 슬라이스 밖 · 보통 단계)
- /admin 분리 → 비밀번호 로그인(`ADMIN_PASSWORD` env, HMAC 쿠키 12h, 1분 5회 제한) — REQ-C06 · 가게 점 근처(PC 12px·터치 22px) 클릭 선택 — REQ-A10 · PWA 매니페스트·도장 아이콘 — REQ-I06 · 체크인 303 상대 경로
- 운영 배포 main 985ccaa (2026-12-18 17:00경), req-coverage 51/51, e2e 53/53
- 함정: 운영 컨테이너에 설정 볼륨이 없어 배포마다 바탕지도 설정이 기본값(vworld)으로 돌아감 · 헤드리스 휴대폰 크기 전체 캡처는 WebGL 지도가 비어 찍힘(부분 clip 은 정상 — 실제 결함 아님) · 운영 포트 0.0.0.0 바인드(외부 미노출, 해커톤 뒤 compose 정리)
- 다음: 공개 전 git 이력 정리(개발 PC 경로·.impeccable) → 레포 public (중앙관제 배정 시)
