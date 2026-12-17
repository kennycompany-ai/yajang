# yajang 헌법

> 모든 세션·슬라이스가 따르는 고정 규칙. 바꾸려면 승인 필요. **100줄 이내 유지.**
> 생성: ob-slice-build S-00 (2026-12-18) · 스펙: `docs/specs/final/`

## 1. 스택
| 층 | 선택 |
|---|---|
| 레포 | 단일 앱 (Next.js 15 App Router) + `data-pipeline/`(Python 수집·판정 스크립트) |
| 웹 | **SSR 우선** — `"use client"` 는 지도(`BigMap`) 같은 실시간 상호작용만. Prisma 싱글톤 `src/lib/prisma.ts` |
| 단일 진입점 | 판정 문구 `src/lib/seoul.ts` · 데이터 출처 `src/lib/sources.ts` · 설정 `src/lib/settings.ts` |
| 호스팅 | service — 공개 시연 URL, main push → ops 배포. develop push → CI(build) |
| 테스트 | unit: Vitest(`tests/unit`) · e2e: Playwright(`tests/e2e`, 포트 `E2E_PORT` — verify.sh 가 배정) · 테스트 이름에 `REQ-xxx`, e2e 제목에 `@S-xx` |
| 데이터 | 스키마 변경 없음 (Checkin 1개). 지도 데이터는 `basemap/`(gitignore)·`public/boundary/` 정적 파일 |

## 2. 절대 하지 않는다
1. 테스트를 **고치거나 지워서** 통과시키기 — 요구사항이 틀렸다고 보이면 멈추고 보고. 예외: 요구사항 변경으로 기대값이 뒤집힌 테스트는 사유를 progress.md 에 적고 교체
2. 존재·버전을 `npm view` 로 확인하지 않은 패키지 추가 (버전은 정확히 고정)
3. 레포 안에 `CLAUDE.md`·`.claude/` 생성
4. DDL·Prisma migrate (이번 스펙 범위에 스키마 변경 없음)
5. 시크릿을 git 에 넣기 — `.env`(chmod 600, gitignore). 개발 PC 경로·내부 드라이브 경로를 추적 파일에 쓰기 (공개 레포 예정)
6. 범위 밖(requirements 의 `범위 밖:`) 기능 구현
7. 화면 문구에 「영업 가능」「신고만 하면 됨」「민원 줄인다」「세계 최초」·「전체 정확도」 쓰기 — 판정은 「조례상」, 땅 구분은 「확인 출발점, 증명 아님」
8. CI 에 테스트 추가 (CI 는 빌드만 — 테스트는 로컬 `verify.sh`)
9. git push — 지휘자만
10. 2026-12-19 07:00 이후 코드·배포 변경

## 3. 완료 정의 (슬라이스)
1. `./scripts/verify.sh` 전부 통과 (필수 단계: typecheck unit e2e — 건너뛰면 실패). 작업 중엔 `SLICE_TAG=@S-xx`, 전체는 커밋 뒤 지휘자가 백그라운드로 — 병합 전 통과 기록 필수
2. 슬라이스의 REQ 마다 그 ID 를 이름에 단 테스트가 있다 — `node scripts/req-coverage.mjs`
3. UI 슬라이스는 `docs/screens/S-xx-*.png` 스크린샷
4. `docs/progress.md` 에 인계 항목 append (한 일 · 함정 · 다음)
5. `docs/features.json` 의 해당 슬라이스 `"passes": true`
6. 커밋 메시지 `[C-466_yajang/S-xx] 제목`

## 4. 작업 순서 (슬라이스 1개)
1. `docs/specs/final/requirements.md`·`design.md` 의 해당 절과 `features.json` 항목만 읽는다
2. REQ 이름을 단 **실패하는 테스트를 먼저** 쓴다 ([기존] REQ 는 이미 동작하므로 테스트가 바로 녹색일 수 있다 — 그때는 기대값 하나를 일부러 틀리게 해 실패를 본 뒤 되돌려 테스트가 실제로 검사함을 확인)
3. 구현 → `SLICE_TAG=@S-xx ./scripts/verify.sh` 녹색까지 반복
4. 설계와 다르게 한 것은 보고 → 리뷰 단계에서 `design.md` §9 편차 로그
5. 완료 정의 3~6

## 5. 실행
- 개발: 컨테이너 `yajang-web`(next dev, 레포 바인드) — 개발 주소 `https://yajang-web.<DEV_DOMAIN>` (내부망)
- e2e: `npx playwright test` 가 이 폴더에서 `next dev -p $E2E_PORT` 를 직접 띄운다(`.next-e2e`, 설정 파일 `.next-e2e/e2e-settings.json`). 개발 DB 는 호스트 포트 `DEV_DB_PORT` 로 접속. `basemap/`·`.env` 가 있어야 한다(worktree 는 본 레포 것을 링크·복사)
- 지도 테스트는 WebGL 이 필요해 chromium 을 swiftshader 로 띄운다 (playwright.config.ts)
- health: `/api/health` · e2e 포트 대역 4600~4679
