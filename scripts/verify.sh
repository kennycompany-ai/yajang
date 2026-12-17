#!/usr/bin/env bash
# 슬라이스 게이트 — yajang (ob-spec-to-project v2 템플릿)
# 전부 통과해야 슬라이스 완료 (docs/CONSTITUTION.md §3). verify-gate 훅이 Stop/SubagentStop 때 이 파일을 돈다.
#
#   ./scripts/verify.sh                     전체
#   SLICE_TAG=@S-03 ./scripts/verify.sh     e2e 를 슬라이스 태그로 좁힘 (반복 중에만)
#   VERIFY_MODE=fast ./scripts/verify.sh    e2e·build 생략 — verify-gate 훅(턴 끝)이 쓴다. 전체는 커밋 후 verify-bg.sh (ADR-0075)
#
# 원칙
#  - REQUIRED 에 든 단계는 "감지 실패 → 건너뜀" 이 아니라 실패다. 파일럿에서 pipefail + 빈 glob 때문에
#    e2e 가 조용히 건너뛰어졌다(발견 7). 건너뛸 수 있는 단계만 REQUIRED 에서 뺀다.
#  - 파일 존재 검사는 compgen -G (빈 glob 이어도 exit 코드만 1, 파이프 없음).
#  - e2e 포트는 worktree 경로 해시로 배정 — 병렬 worktree 가 같은 포트를 잡지 않게(발견 8).
#    playwright.config 는 process.env.E2E_PORT(·E2E_PORT_2) 를 읽어야 한다.
set -euo pipefail
cd "$(dirname "$0")/.."

REQUIRED="${VERIFY_REQUIRED:-typecheck unit e2e}"   # 예: "typecheck lint unit e2e"  (+ pytest)
PY_DIRS=""                               # 예: "apps/agent"  — 없으면 빈 문자열
E2E_PORT_BASE="${E2E_PORT_BASE:-4600}" # 예: 3900 — 다른 프로젝트 e2e 대역과 겹치지 않게

RAN=(); SKIPPED=()
step() { printf '\n== %s %s\n' "$1" "${2:-}"; RAN+=("$1"); }   # step <단계> [설명]
skip() {  # skip <단계> <사유>
  if [[ " $REQUIRED " == *" $1 "* ]]; then
    printf '\n❌ 필수 단계 "%s" 를 실행할 수 없음 — %s\n' "$1" "$2" >&2; exit 1
  fi
  printf '\n== %s — 건너뜀 (%s)\n' "$1" "$2"; SKIPPED+=("$1")
}
has() { compgen -G "$1" >/dev/null; }
pkg_script() { [ -f package.json ] && node -e "process.exit(require('./package.json').scripts?.['$1'] ? 0 : 1)"; }

# 1. typecheck
if pkg_script typecheck; then step typecheck; npm run typecheck
elif [ -f tsconfig.json ]; then step typecheck; npx tsc --noEmit
else skip typecheck "typecheck 스크립트·tsconfig 없음"; fi

# 2. lint
if pkg_script lint; then step lint; npm run lint
else skip lint "lint 스크립트 없음"; fi

# 2.5 testdb — 일회용 postgres (ob-test-setup internal 형태, scripts/testdb.sh). dev DB 무접촉
#   TEST_DATABASE_URL 을 export → Vitest(DB 테스트)·Playwright webServer 가 사용. 종료 시 trap 으로 삭제
if [ -x scripts/testdb.sh ]; then
  step testdb "일회용 postgres"
  eval "$(scripts/testdb.sh up)"
  trap 'scripts/testdb.sh down' EXIT
else
  skip testdb "scripts/testdb.sh 없음 (service 형태는 dev DB 안 test DATABASE 사용)"
fi

# 3. unit — test:unit(ob-test-setup) > test
# fast 모드에 test:unit:fast 가 있으면 그것만 (느린 브라우저 테스트 제외 — 전체는 verify-bg, ADR-0075)
if [ "${VERIFY_MODE:-full}" = fast ] && pkg_script test:unit:fast; then step unit "(fast — test:unit:fast)"; npm run test:unit:fast
elif pkg_script test:unit; then step unit; npm run test:unit
elif pkg_script test; then step unit; npm test
else skip unit "test 스크립트 없음"; fi

# 4. pytest (Python 앱)
if [ -n "$PY_DIRS" ]; then
  for d in $PY_DIRS; do
    if [ -f "$d/pyproject.toml" ]; then step "pytest:$d"; (cd "$d" && uv run pytest -q)
    else skip pytest "$d/pyproject.toml 없음"; fi
  done
fi

# fast 모드 — verify-gate 턴 끝 검사 (ADR-0075). e2e·build 는 커밋 후 verify-bg.sh 가 백그라운드로 돈다
if [ "${VERIFY_MODE:-full}" = fast ]; then
  printf '\n실행: %s\n' "${RAN[*]}"
  printf '⚡ fast 통과 — e2e·build 는 커밋 후 .claude/scripts/verify-bg.sh (병합 전 필수)\n'
  exit 0
fi

# 4.5 지도 데이터 — basemap/ 은 gitignore(수백 MB). 스냅샷·worktree 에 없으면 .env 의 BASEMAP_SRC 를 링크한다
if [ ! -e basemap ] && [ -f .env ]; then
  src=$(sed -n 's/^BASEMAP_SRC=//p' .env | tail -1)
  if [ -n "$src" ] && [ -d "$src" ]; then ln -s "$src" basemap; printf '\n== basemap 링크 — %s\n' "$src"; fi
fi

# 5. e2e
cfg=""
for g in playwright.config.* apps/*/playwright.config.*; do
  if has "$g"; then cfg=$(compgen -G "$g" | head -1); break; fi
done
if [ -n "$cfg" ]; then
  h=$(printf '%s' "$PWD" | cksum | cut -d' ' -f1)
  export E2E_PORT="${E2E_PORT:-$((E2E_PORT_BASE + (h % 40) * 2))}"
  export E2E_PORT_2="${E2E_PORT_2:-$((E2E_PORT + 1))}"   # 목 서버 등 보조 포트
  step e2e "(${SLICE_TAG:-전체}) — $cfg · 포트 $E2E_PORT/$E2E_PORT_2"
  if [ -n "${SLICE_TAG:-}" ]; then
    npx playwright test -c "$cfg" --grep "$SLICE_TAG" --pass-with-no-tests
  else
    npx playwright test -c "$cfg"
  fi
else
  skip e2e "playwright.config 없음"
fi



printf '\n실행: %s\n' "${RAN[*]}"
if [ ${#SKIPPED[@]} -gt 0 ]; then printf '건너뜀: %s\n' "${SKIPPED[*]}"; fi
printf '✅ verify 통과\n'
