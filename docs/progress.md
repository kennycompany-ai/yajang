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
