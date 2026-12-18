# 야장 길잡이 본선 제출본 — design

> 구현 계약. 슬라이스 구현이 이 문서를 그대로 쓴다. 변경은 §9 편차 로그에 남긴다.

## 1. 레포 구조
```
yajang/
├─ src/app/            화면(App Router) · api/
├─ src/components/     BigMap.tsx(메인 지도, client) · ShopMap · Sources · ReExtract
├─ src/lib/            seoul.ts(판정 문구 단일 소스) · settings.ts · shops.ts · citydata.ts · extract.ts · prisma.ts
├─ public/boundary/    구 경계·역·통계 JSON (seoul-shops-stats.json)
├─ basemap/            seoul.pmtiles · shops-index.json (gitignore, 파이프라인 산출)
├─ data-pipeline/      수집·판정 스크립트 (Python)
├─ tests/unit/         Vitest
├─ tests/e2e/          Playwright (@S-xx 태그)
├─ docs/  CONSTITUTION.md · specs/final/ · features.json · progress.md
└─ scripts/ verify.sh · verify-bg.sh · req-coverage.mjs
```
- 호스팅: service (공개 시연 URL, ops-server 배포) · 트랙 A (Next.js 15 + Prisma)
- 배포: main push → `.github/workflows/deploy.yml` (Dockerfile.prod). develop push → `ci.yml`(build)

## 2. 데이터 모델
- **스키마 변경 없음.** 기존 `Checkin` 모델 그대로 (`prisma/schema.prisma`). 마이그레이션 추가 없음 → G2 스키마 승인 대상 아님
- 새 기능의 데이터는 모두 정적 파일에서 읽는다:
  - `public/boundary/seoul-shops-stats.json` — `fetched_at` · `mapped` · `missing{사유:수}` · `total{상태:수}` · `services{코드:{kind,open}}` · `by_gu` · `ordinances`
  - `src/lib/sources.ts` (신규) — 데이터 출처 목록 상수 (이름·기관·방식·기준일·쓰는 곳·서울 열린데이터 여부). `/sources` 와 README 표의 단일 소스
  - 대조 결과 수치(190/169/0/21)는 `src/lib/sources.ts` 상수 (출처: `data-pipeline` 대조 산출, 2026-12-18)

## 3. API
| 메서드 | 경로 | 내용 | REQ |
|---|---|---|---|
| GET | `/api/search?q=` | 서울 가게 이름·주소 검색, 최대 20 | B01·B03 |
| POST | `/api/settings` | form `basemap` 저장 → 303 상대 Location | C04·C05 |
| POST | `/api/checkin` | form `shopId`·`kind` → 303 / 400 | H05 |
| GET | `/api/health` | `{status, sha}` | I01 |
| GET | `/tiles/{z}/{x}/{y}` | pmtiles 벡터 타일 | A04 |
- 신규 API 없음. 면적 합계(D06·D07)는 화면 안 계산, 서버 전송 없음

## 4. 라우트 · 화면
| 경로 | 화면 | 렌더 | REQ |
|---|---|---|---|
| `/` | S1 지도 · S2 확인서 · S3 비교 | SSR 껍데기 + `BigMap` client (지도 상호작용) | A·B·C01~03·D·E·F·G01 |
| `/sources` (신규) | S4 데이터 출처 | SSR (stats JSON 서버에서 읽음) | G02~G05 |
| `/gu` | S5 구청 | SSR force-dynamic | H01 |
| `/gu/rules` | S6 다른 자치구 | SSR | H02 |
| `/shop/[id]` | S7 가게 상세 | SSR, 없으면 notFound | H03·H04 |
| `/admin` | S8 관리자 · 지도 설정 (VPN 전용) | SSR + 네이티브 form POST | C04·C05·C06 |
- 「서울 전체 보기」(A08)·「데이터 출처」 링크(G01)는 `BigMap` 안 버튼/링크. 바깥 면적 입력(D06·D07)은 `BigMap` 확인서 ②줄 안 `<input inputmode="decimal">`, 상태는 가게가 바뀌면 비움

## 5. 인증 · 권한
- 없음 (공개 시연). 역할 탭은 보기 전환일 뿐 권한이 아니다 (F01)

## 6. 단일 진입점
- 판정 문구: `src/lib/seoul.ts` (`SEOUL_STATUS`·`seoulVerdict`) — 화면·테스트 모두 여기서
- 데이터 출처: `src/lib/sources.ts` — `/sources`·README 표·지도 출처 문구
- 설정: `src/lib/settings.ts` · DB: `src/lib/prisma.ts`

## 7. 외부 의존
| 패키지 | 용도 | 비고 |
|---|---|---|
| `@playwright/test` (dev) | e2e | 버전은 `~/.cache/ms-playwright` 에 있는 chromium 과 맞는 것으로 고정, 없으면 `npx playwright install chromium` |
| `vitest` (dev) | unit | `npm view` 로 확인 후 고정 |
- 런타임 의존 추가 없음

## 8. 테스트 · 검증
| 층 | 도구 | REQ |
|---|---|---|
| unit | Vitest — `seoul.ts` 문구·금지어, 면적 계산 함수, sources 상수, README·추적 파일 검사 | D02·D06·D07·D10·G05·I02·I03·I04 |
| e2e | Playwright, chromium, 데스크톱 1440×900 + 휴대폰 390×844 | 나머지 전부 |
- e2e 서버: Playwright `webServer` 가 그 worktree 에서 `next dev -p $E2E_PORT` (기본 3311) 실행. `DATABASE_URL` 은 개발 DB(127.0.0.1:`DEV_DB_PORT`) 로 덮어쓴다. `basemap/`·`node_modules/`·`.env` 는 본 레포 것을 링크
- 지도 대기: `.bm-panel` 등장 + `window.__bm?.ready`(BigMap 이 개발·테스트용으로 노출하는 지도 준비 신호 — 줌·중심 조회용) 
- 브이월드 실패(C02)는 `page.route` 로 `api.vworld.kr` 를 500 으로 막아 확인. 키 없음(C03)은 BigMap 의 시작 바탕 계산을 `src/lib/basemap.ts` 의 `initialBase(key, def)` 로 분리해 unit 으로 확인 + 버튼 비활성은 e2e 에서 서버 props 없이 확인할 수 없으므로 unit 범위로 둔다
- `scripts/verify.sh` 단계: typecheck(tsc) → lint(next lint, 없으면 생략) → unit(vitest) → e2e(playwright) → build(next build) — REQUIRED: typecheck·unit·e2e
- `VERIFY_MODE=fast`: typecheck·unit 만
- `scripts/req-coverage.mjs`: tests/ 의 `REQ-…` 수집 → requirements 정의 48개 대비

## 9. 설계 편차 로그 (ob-slice-build 리뷰 단계가 append)
| 슬라이스 | 원설계 | 실제 | 사유 | 승인 |
|---|---|---|---|---|
| S-01 | `src/lib/basemap.ts` 에 `initialBase` 만 | `baseDisabled(b, key)` 도 추가, BigMap 바탕 버튼 disabled·title 에 사용 | C03 「브이월드 두 버튼 누를 수 없음」을 unit 으로 확인. 동작 동일 | 지휘자 2026-12-18 |
| S-01 | BigMap 변경 없음(회귀 테스트만) | BigMap 최소 수정 — 시작 바탕 `initialBase`·버튼 `baseDisabled`·`window.__bm`(NODE_ENV≠production 에서만)·도장 `sealOf`(seoul.ts) 사용. S-02 는 이 위에서 시작 | 테스트가 지도 상태를 읽고 C03·D02 를 unit 으로 확인 | 지휘자 2026-12-18 |
| S-01 | D10 검사 = seoul.ts·BigMap.tsx | D10 검사 범위 = `src/app/**`·`src/components/**` 의 .ts/.tsx 전체 + `src/lib/seoul.ts` (주석 포함). `/gu/rules` 문구 「옥외영업 가능 여부」→「옥외영업을 할 수 있는지」 | 화면 문구 전체에 금지어가 없음을 보장 | 지휘자 2026-12-18 |
| S-03 | `/sources` 에 판정 상태별 가게 수 (SEOUL_STATUS 전체) | `seoul-shops-stats.json` `total` 에 있는 상태만 표시 — 현재 limit22 없음 → 6개 | stats 값 그대로(G03·G04). 없는 상태를 0으로 지어내지 않음 | 지휘자 2026-12-18 |
| S-03 | 스크린샷 별도 저장 | e2e 가 `SCREENS=1` 일 때만 `docs/screens/S-03-*.png` 저장 | 평소 검증에서 추적 파일이 바뀌지 않게 | 지휘자 2026-12-18 |
| S-02 | 지도 이동 범위 maxBounds [[126.45,37.28],[127.45,37.85]] · minZoom 9.5 | maxBounds [[126.40,37.15],[127.55,38.0]] · minZoom 9 | 휴대폰 세로 화면(390×844)에서 위아래 범위가 좁아 줌이 강제로 올라가 서울 전체가 안 들어옴. 서울 밖은 mask 가 덮음 | 지휘자 2026-12-18 |
| S-02 | 「서울 전체 보기」 = fitBounds | 지도 여백(padding) 초기화 → `cameraForBounds`(화면 여백 반영) → easeTo, 줌 상한 12 | 가게 선택 easeTo 가 남긴 여백이 fitBounds 여백에 더해져 휴대폰에서 맞출 수 없었음 | 지휘자 2026-12-18 |
| S-02 | 버튼·링크 위치 = 제목칸 아래 줄 또는 지도 모서리 | 제목칸 맨 아래 줄 `.bm-tools` (왼쪽 「서울 전체 보기」, 오른쪽 「데이터 출처」) | 범례가 접히거나 휴대폰에서 범례가 숨어도 항상 보이는 자리 | 지휘자 2026-12-18 |
| S-02 | owns = s02 테스트만 | owns 밖 테스트 2개 수정: s01-card D04 줄 수 3→4(D05 로 ④줄 추가), s01-map A03 확장(조례 없음 20개 구 = 기본값 = 범례 색) | 요구사항 변경으로 기대값이 바뀜(CONSTITUTION §2-1 예외) · A03 갭 해소 지시 | 지휘자 2026-12-18 |
| S-02 | 요구사항 문구 REQ-D06 「1~999 사이」 | 「0 초과 999 이하」로 정정 (D07 범위와 일치, 빈 칸도 안내) | D06·D07 범위 표현 불일치 — 구현은 D07 기준 | 지휘자 2026-12-18 |
| S-04 | 데이터 출처 15개 (S-03) | `sources.ts` 에 「행정안전부_식품_일반음식점 조회서비스」(mois_restaurant) 추가 → 16개 | `/gu/rules` 중구 예시 가게가 쓰는 데이터 — I02 「화면에 쓰는 모든 데이터」 | 지휘자 2026-12-18 |
| S-04 | `.env.example` 외 `.env*` 금지 (I03) | `.env.production.example` → `docs/deploy/env.production.example` 이동, setup.sh 삭제 목록 경로 갱신 | setup.sh 는 이 파일을 읽지 않음(heredoc 생성) — 참고용으로 보존 | 지휘자 2026-12-18 |
| S-04 | REQ-I04 문구에 금지 경로를 그대로 적음 | 「개발 PC 홈 폴더 경로·내부 드라이브 경로·내부 설계 메모 폴더」로 일반화, 검사 목록은 `tests/unit/s04-repo.test.ts` | 스펙 문서가 자기 검사에 걸림 | 지휘자 2026-12-18 |
| S-04 | I04 검사 = 홈 경로·드라이브·메모 폴더 | + 홈 아래 비밀 폴더·리눅스·맥 사람 홈 폴더 경로 일반형·내부 개발 도메인·VPN(CGNAT) 대역 주소 | 공개 레포에 내부망·PC 정보가 남지 않게 (리뷰 E·C) | 지휘자 2026-12-18 |
| S-04 | owns = README·.gitignore·s04 테스트 | owns 밖: `data-pipeline/keys.py`(신규)+스크립트 6개 키 읽기 통일 · setup.sh 배포 경로 기본값 `${HOME}`·`DEV_DOMAIN`/`VPN_BIND_ADDR` 환경변수 · `.env.example` 변수 이름 · docker-compose.yml·CONSTITUTION 내부 주소 표기 · `settings.ts`(isBasemap `Object.hasOwn`, 파일 값 재검사) · `api/settings` POST 같은 출처 확인(다른 Origin/Referer → 403, 둘 다 없으면 허용) | 비밀·내부 경로 제거 + 보안 리뷰 MEDIUM 2건 | 지휘자 2026-12-18 |
| 운영 후 | 지도 설정 `/gu/settings` 공개 | `/admin` 으로 이동(VPN 전용) — Cloudflare 헤더(`cf-connecting-ip`·`cf-ray`·`cdn-loop`) 있으면 화면·저장 API 404, 운영에선 Host 가 VPN 대역 IP·루프백일 때만(LAN·공인 IP 직접 접속 차단, 보안 리뷰 MEDIUM), 공개 메뉴 링크 제거. 체크인 303 을 상대 경로로(X-Forwarded-Host 오픈 리다이렉트, LOW). REQ-C06 신규, C04·C05·I02 경로 갱신 | 운영 주소에서 누구나 바탕지도를 바꿀 수 있었음 (Kenny 지적 2026-12-18) | Kenny 2026-12-18 |
| 운영 후 | 가게 점은 레이어 클릭(점 정확히 눌러야 선택) | 누른 곳 주변 12px(PC)·22px(터치) 안 가장 가까운 가게 선택, 커서·툴팁도 같은 판정. PWA 매니페스트·아이콘(도장 「야장」)·appleWebApp 추가, 서비스 워커 없음. REQ-A10·I06 신규 | Kenny 지적 2026-12-18 — 점을 정확히 찍기 어려움 · PWA 확인 | Kenny 2026-12-18 |
| 운영 후 | `/admin` VPN·Cloudflare 헤더 판정 | 비밀번호 로그인으로 교체 — `ADMIN_PASSWORD`(운영 .env.production) → HMAC 서명 쿠키, 로그인 시도 1분 5회 제한, 로그아웃. 공개 도메인에서도 로그인하면 열림. REQ-C06 문구 교체 | Kenny 2026-12-18 「VPN 말고 로그인으로」 | Kenny 2026-12-18 |
