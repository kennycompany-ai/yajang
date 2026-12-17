#!/usr/bin/env bash
# Kenny Company — Project Boilerplate Setup
#
# 3 단계로 분리되어 있다. 값이 태어나는 곳은 2단계뿐이다.
#
#   1) collect  질문 → 메모리 변수. 파일 조작 없음
#   2) persist  변수 → .env (/ .env.production) 기록   ← 값의 유일한 발원지
#   3) apply    .env 를 다시 읽어 세팅 실행             ← 값을 읽기만 함
#
# 3단계가 1단계 변수를 재사용하지 않고 .env 를 다시 읽는 것이 핵심이다.
# 그래야 ".env 에 없는 값은 세팅에 영향을 줄 수 없다" 가 구조적으로 보장된다.
#
# 호스팅 형태 (HOSTING, 첫 질문):
#   service   고객용 서비스. dev compose + ops-server 배포(docker-compose.prod.yml, deploy.yml)
#   internal  Kenny 전용 업무도구 (ADR-0065). dev-server 에서 운영 빌드로 상시 구동,
#             prod compose·.env.production·deploy workflow 를 만들지 않는다
#
# 사용법:
#   ./setup.sh                     대화형 (1 → 2 → 3)
#   ./setup.sh --apply             질문 없이 기존 .env 로 3단계만 재실행
#   <boilerplate>/setup.sh --target apps/web
#                                  기존 레포 루트에서 실행 — 모노레포 하위 앱으로 생성 (internal 전용)
#
# 비대화 모드 (자동화·테스트) — 질문 대신 같은 이름의 환경변수를 읽는다:
#   NONINTERACTIVE=1 HOSTING=internal PROJECT_NAME=mytool DEV_WEB_PORT=3100 DEV_DB_PORT=5500 ./setup.sh
#   변수: HOSTING PROJECT_NAME WEB_CONTAINER DOMAIN DEV_WEB_PORT PROD_WEB_PORT DEV_DB_PORT
#         PROD_DEPLOY_PATH BIND_ADDR ENABLE_WORKER ENABLE_REDIS ENABLE_BACKUP DEV_REDIS_PORT
#   기존 .env 덮어쓰기: CONFIRM_OVERWRITE=<기존 PROJECT_NAME>  /  사용 중 포트 허용: ALLOW_PORT_IN_USE=1

set -euo pipefail
shopt -u patsub_replacement 2>/dev/null || true

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd -P)"
NONINTERACTIVE="${NONINTERACTIVE:-0}"

MODE=interactive
TARGET=""
while [ $# -gt 0 ]; do
  case "$1" in
    --apply) MODE=apply; shift ;;
    --target) [ $# -ge 2 ] || { echo "--target 에 디렉터리를 지정하세요"; exit 1; }
              TARGET="$2"; shift 2 ;;
    --target=*) TARGET="${1#--target=}"; shift ;;
    -h|--help)
      awk 'NR>1 && /^#/ {sub(/^# ?/, ""); print; next} NR>1 {exit}' "$0"
      exit 0 ;;
    *) echo "알 수 없는 인자: $1 (--apply / --target <dir> / --help)"; exit 1 ;;
  esac
done

# ─────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────

die() { echo "  ❌ $*"; exit 1; }

# 질문 하나. 비대화 모드에서는 같은 이름의 환경변수(없으면 기본값)를 쓴다.
ask() {
  local var_name="$1" prompt="$2" default="$3" value
  if [ "$NONINTERACTIVE" = "1" ]; then
    value="${!var_name:-$default}"
    echo "  ${prompt}: ${value}"
  else
    read -r -p "  ${prompt} [${default}]: " value || value=""
    value="${value:-$default}"
  fi
  printf -v "$var_name" '%s' "$value"
}

# 정규식 검증이 붙은 ask. 대화형은 다시 묻고, 비대화형은 중단한다.
ask_valid() {
  local var_name="$1" prompt="$2" default="$3" regex="$4" hint="$5"
  while true; do
    ask "$var_name" "$prompt" "$default"
    [[ "${!var_name}" =~ $regex ]] && return
    echo "    ⚠ ${hint}"
    [ "$NONINTERACTIVE" = "1" ] && exit 1
  done
}

ask_port() {
  local var_name="$1" prompt="$2" default="$3" value confirm
  while true; do
    ask "$var_name" "$prompt" "$default"
    value="${!var_name}"
    if ! [[ "$value" =~ ^[0-9]+$ ]] || [ "$value" -lt 1024 ] || [ "$value" -gt 65535 ]; then
      echo "    ⚠ 포트 범위: 1024-65535"
      [ "$NONINTERACTIVE" = "1" ] && exit 1
      continue
    fi
    if ss -tln 2>/dev/null | grep -q ":${value} " || \
       docker ps --format '{{.Ports}}' 2>/dev/null | grep -q ":${value}->"; then
      echo "    ⚠ 포트 ${value} 이미 사용 중"
      if [ "$NONINTERACTIVE" = "1" ]; then
        [ "${ALLOW_PORT_IN_USE:-0}" = "1" ] && return
        echo "    (비대화 모드: ALLOW_PORT_IN_USE=1 로 무시 가능)"; exit 1
      fi
      read -r -p "    그래도 사용? [y/N]: " confirm || confirm=""
      case "$confirm" in [yY]*) ;; *) continue ;; esac
    fi
    return
  done
}

# .env 에서 값 하나를 안전하게 읽는다.
# source 를 쓰지 않는 이유: DATABASE_URL 의 쿼리스트링에 & 가 있어 셸이
# 백그라운드 실행으로 해석한다. .env 는 셸 스크립트가 아니라 데이터다.
env_get() {
  local key="$1" file="$2" v
  [ -f "$file" ] || return 0
  v=$(grep -E "^${key}=" "$file" 2>/dev/null | head -1 | cut -d= -f2-) || true
  v="${v%\"}"; v="${v#\"}"
  printf '%s' "$v"
}

# y 로 답한 항목만 쉼표로 이어 COMPOSE_PROFILES 값을 만든다
build_profiles() {
  local out="" pair
  for pair in "$@"; do
    [ "${pair#*=}" = "y" ] && out="${out:+$out,}${pair%%=*}"
  done
  printf '%s' "$out"
}

# 템플릿 렌더 — render <src> <dst> <PLACEHOLDER> <값> ... (값은 여러 줄 가능)
render() {
  local src="$1" dst="$2" s
  shift 2
  s="$(cat "$src"; printf x)"; s="${s%x}"
  while [ $# -gt 0 ]; do
    s="${s//"$1"/"$2"}"
    shift 2
  done
  printf '%s' "$s" > "$dst"
  if grep -qE '__[A-Z_]+__' "$dst"; then
    die "$dst 에 치환되지 않은 플레이스홀더: $(grep -oE '__[A-Z_]+__' "$dst" | sort -u | tr '\n' ' ')"
  fi
}

# npm 패키지명 조각으로 쓸 수 있게 정리 (소문자, 허용 문자 외 → -)
npm_slug() {
  printf '%s' "$1" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9-]+/-/g; s/^-+//; s/-+$//'
}

# 내부망 값은 레포에 적지 않는다 — 환경변수로 받는다 (공개 레포 대비, .env.example 에 이름만)
#   DEV_DOMAIN    : 개발 서버 접속 도메인 (https://<컨테이너>.$DEV_DOMAIN)
#   VPN_BIND_ADDR : VPN 에서 포트로 직접 붙을 때 바인드할 주소 (안내 문구용)
DEV_DOMAIN="${DEV_DOMAIN:-dev.example.com}"
VPN_BIND_ADDR="${VPN_BIND_ADDR:-100.x.y.z}"

# 입력 검증 정규식 — 수집 단계와 --apply(.env 재읽기) 양쪽에서 같은 것을 쓴다.
# .env 는 손으로 고칠 수 있는 파일이므로, 경로·이름으로 쓰이는 값은 읽을 때 다시 검사한다.
RE_PROJECT='^[a-z0-9][a-z0-9_-]*$'
RE_CONTAINER='^[a-z0-9][a-z0-9-]*$'                       # NPM catch-all 정규식과 같은 문자 집합
RE_PACKAGE='^@[a-z0-9][a-z0-9-]*/[a-z0-9][a-z0-9-]*$'
RE_TARGET='^[A-Za-z0-9._-]+(/[A-Za-z0-9._-]+)*$'
RE_HOST='^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
RE_ABS_PATH='^/[A-Za-z0-9._/-]+$'

# 앱 경로 검증 — 문자 집합, . / .. 구성요소 거부, 심볼릭 링크로 레포 루트 밖을 가리키는지 확인
check_target() {
  local t="$1" root="$2" real
  [[ "$t" =~ $RE_TARGET ]] || die "앱 경로는 영숫자·.·_·- 와 / 만 허용합니다: '$t'"
  case "/$t/" in */./*|*/../*) die "앱 경로에 . 또는 .. 구성요소는 쓸 수 없습니다: '$t'" ;; esac
  real="$(realpath -m "$root/$t")"
  case "$real" in "$root"/*) ;; *) die "앱 경로가 레포 루트 밖으로 해석됩니다 (심볼릭 링크?): '$t' → $real" ;; esac
}

# ─────────────────────────────────────────────────────────────
# 0) 작업 디렉터리 결정 — 단일 앱(스크립트 위치) / 모노레포 하위 앱(--target)
# ─────────────────────────────────────────────────────────────

REPO_ROOT=""
NEED_COPY=0
if [ -n "$TARGET" ]; then
  TARGET="${TARGET#./}"; TARGET="${TARGET%/}"
  REPO_ROOT="$(pwd -P)"
  check_target "$TARGET" "$REPO_ROOT"
  APP_DIR="$REPO_ROOT/$TARGET"
  if [ ! -f "$APP_DIR/setup.sh" ]; then
    [ "$MODE" = "apply" ] && die "$TARGET 에 앱이 없습니다. --apply 없이 먼저 생성하세요."
    if [ -d "$APP_DIR" ] && [ -n "$(ls -A "$APP_DIR" 2>/dev/null)" ]; then
      die "$TARGET 가 비어 있지 않습니다. 빈 디렉터리 또는 새 경로를 지정하세요."
    fi
    NEED_COPY=1   # 템플릿 복사는 수집이 끝난 뒤(2단계 직전)에 한다 — 중간 취소 시 흔적을 남기지 않는다
  else
    cd "$APP_DIR"
  fi
else
  cd "$SCRIPT_DIR"
fi

# ─────────────────────────────────────────────────────────────
# 1) COLLECT — 질문만 한다. 파일은 건드리지 않는다.
# ─────────────────────────────────────────────────────────────

if [ "$MODE" = "interactive" ]; then
  echo "============================================"
  echo "  Kenny Company — Project Setup${TARGET:+  (모노레포: $TARGET)}"
  echo "============================================"

  # 안전장치 — 이미 세팅된 프로젝트를 덮어쓰려는 것인지 확인한다.
  # DB_PASSWORD 가 재생성되면 기존 DB 볼륨과 어긋나 접속이 끊긴다.
  if [ -f .env ] || [ -f .env.production ]; then
    EXISTING_NAME=$(env_get PROJECT_NAME .env)
    echo ""
    echo "  ⚠  이미 세팅된 프로젝트입니다${EXISTING_NAME:+ (PROJECT_NAME=$EXISTING_NAME)}"
    for f in .env .env.production; do
      [ -f "$f" ] && echo "     $f  (수정: $(date -r "$f" '+%Y-%m-%d %H:%M'))"
    done
    echo ""
    echo "  계속하면 .env 가 새로 생성되고 DB 비밀번호도 새로 발급됩니다."
    echo "  기존 DB 볼륨이 남아 있으면 비밀번호 불일치로 접속이 끊깁니다."
    echo "  → 설정만 다시 적용하려면:  ./setup.sh --apply"
    echo ""
    if [ "$NONINTERACTIVE" = "1" ]; then
      CONFIRM="${CONFIRM_OVERWRITE:-}"
    else
      read -r -p "  정말 덮어쓰려면 프로젝트명을 입력하세요 (취소: Enter): " CONFIRM || CONFIRM=""
    fi
    if [ -z "$CONFIRM" ] || { [ -n "$EXISTING_NAME" ] && [ "$CONFIRM" != "$EXISTING_NAME" ]; }; then
      echo "  취소했습니다."
      [ "$NONINTERACTIVE" = "1" ] && echo "  (비대화 모드: CONFIRM_OVERWRITE=<기존 PROJECT_NAME> 필요)"
      exit 1
    fi
    STAMP=$(date +%Y%m%d-%H%M%S)
    for f in .env .env.production; do
      [ -f "$f" ] && cp -p "$f" "${f}.bak-${STAMP}" && echo "  백업: ${f}.bak-${STAMP}"
    done
  fi

  echo ""
  echo "1/3  수집 — Project Configuration"
  echo "-------------------------------------------"
  echo "     호스팅 형태 — 누가 쓰나? 고객·외부 사용자 → service / Kenny 전용 업무도구 → internal (ADR-0065)"

  if [ -n "$TARGET" ]; then
    ask_valid HOSTING "Hosting (service|internal)" "internal" '^internal$' \
      "--target(모노레포 하위 앱)은 internal 만 지원합니다 — ops-server 배포 파이프라인은 단일 앱 레포 기준"
  else
    ask_valid HOSTING "Hosting (service|internal)" "service" '^(service|internal)$' "service 또는 internal"
  fi

  if [ -n "$TARGET" ]; then
    DEFAULT_NAME=$(npm_slug "$(basename "$REPO_ROOT")-$(basename "$TARGET")")
  else
    DEFAULT_NAME=myproject
  fi
  ask_valid PROJECT_NAME "Project slug (lowercase, no spaces)" "$DEFAULT_NAME" \
    "$RE_PROJECT" "소문자·숫자·-·_ 만 (첫 글자는 소문자/숫자)"

  if [ "$HOSTING" = "service" ]; then
    ask_valid DOMAIN     "Production domain"                   "${PROJECT_NAME//_/-}.kennycompany.co.kr" \
      "$RE_HOST" "호스트명 형식 (소문자·숫자·-·. , 예: myproject.kennycompany.co.kr)"
    ask_port DEV_WEB_PORT   "Dev web port"                     "3000"
    ask_port PROD_WEB_PORT  "Prod web port"                    "3001"
    ask_port DEV_DB_PORT    "Dev DB external port"             "5432"
    ask_valid PROD_DEPLOY_PATH "Prod deploy path on ops-server" "${HOME}/${PROJECT_NAME}" \
      "$RE_ABS_PATH" "절대경로, 영숫자·.·_·-·/ 만"
  else
    ask_valid WEB_CONTAINER "Web container name (= https://<이름>.${DEV_DOMAIN})" "$PROJECT_NAME" \
      "$RE_CONTAINER" "NPM catch-all 규칙: 소문자·숫자·- 만 (밑줄 불가)"
    ask_port DEV_WEB_PORT   "Web host port (로컬 확인용)"       "3000"
    ask_port DEV_DB_PORT    "DB host port (host npm run dev 용)" "5432"
  fi

  echo "     포트 바인드 주소 — 기본 127.0.0.1. VPN 에서 포트로 직접 붙으려면 ${VPN_BIND_ADDR} (VPN 주소)"
  ask_valid BIND_ADDR "Bind address for host ports" "127.0.0.1" \
    '^([0-9]{1,3}\.){3}[0-9]{1,3}$' "IPv4 주소 형식 (예: 127.0.0.1, ${VPN_BIND_ADDR})"

  echo ""
  echo "     선택 서비스 — 나중에 .env 의 COMPOSE_PROFILES 로 바꿀 수 있습니다"
  echo "-------------------------------------------"

  ask ENABLE_WORKER  "Include worker service? (y/n)"       "n"
  ask ENABLE_REDIS   "Include Redis? (y/n)"                "n"
  ask ENABLE_BACKUP  "Include R2 backup container? (y/n)"  "y"

  if [ "$ENABLE_REDIS" = "y" ]; then
    ask_port DEV_REDIS_PORT "Redis host port" "6379"
  else
    DEV_REDIS_PORT="${DEV_REDIS_PORT:-6379}"
  fi

  DB_PASSWORD=$(openssl rand -hex 16)

  if [ -n "$TARGET" ]; then
    APP_PACKAGE="@$(npm_slug "$(basename "$REPO_ROOT")")/$(npm_slug "$(basename "$TARGET")")"
    [[ "$APP_PACKAGE" =~ $RE_PACKAGE ]] || die "패키지명을 만들 수 없습니다: '$APP_PACKAGE' (레포·앱 디렉터리명 확인)"
    echo "  패키지명: ${APP_PACKAGE}"
  fi

  # ───────────────────────────────────────────────────────────
  # 2) PERSIST — 수집한 값을 .env 에 기록한다. 여기가 유일한 발원지.
  # ───────────────────────────────────────────────────────────

  if [ "$NEED_COPY" = "1" ]; then
    mkdir -p "$APP_DIR"
    # 템플릿 사본 — 레포 메타(.git/.github)·산출물·시크릿·앱 lockfile 제외
    # (.github 는 레포 루트에만 의미가 있고, lockfile 은 루트 package-lock.json 하나로 관리한다)
    tar -C "$SCRIPT_DIR" --anchored \
      --exclude=./.git --exclude=./.github --exclude=./node_modules --exclude=./.next \
      --exclude=./data --exclude=./logs --exclude=./backups \
      --exclude=./.env --exclude=./.env.production --exclude=./.env.local \
      --exclude='./.env*.bak-*' --exclude=./package-lock.json --exclude=./next-env.d.ts \
      -cf - . | tar -C "$APP_DIR" -xf -
    cd "$APP_DIR"
    echo ""
    echo "  ✓ 템플릿 복사 → $TARGET"
  fi

  echo ""
  echo "2/3  기록 — .env 생성"
  echo "-------------------------------------------"

  # 비밀번호가 담긴 파일은 태어날 때부터 600 — 3단계 chmod 전에 중단돼도 노출되지 않게
  OLD_UMASK=$(umask)
  umask 077

  if [ "$HOSTING" = "service" ]; then
    PROD_DB_PASSWORD=$(openssl rand -hex 16)
    DEV_PROFILES=$(build_profiles "worker=$ENABLE_WORKER" "redis=$ENABLE_REDIS")
    PROD_PROFILES=$(build_profiles "worker=$ENABLE_WORKER" "redis=$ENABLE_REDIS" "backup=$ENABLE_BACKUP")

    cat > .env <<EOF
# === ${PROJECT_NAME} Dev ===
# Generated by setup.sh — $(date +%Y-%m-%d)
# 이 파일이 dev 설정의 유일한 소스다. compose 파일은 수정하지 않는다.

# --- Project ---
PROJECT_NAME=${PROJECT_NAME}
# 호스팅 형태 — 파일 구성을 결정하므로 수동으로 바꾸지 않는다 (README 「호스팅 형태」)
HOSTING=service

# --- Timezone (ADR-0042: .env 가 유일한 소스) ---
TZ=Asia/Seoul

# --- Compose 프로파일 (선택 서비스 on/off 스위치) ---
# 여기 나열된 프로파일의 서비스만 기동된다. 쉼표로 여러 개.
# 사용 가능: worker, redis
# 끈 서비스가 이미 떠 있다면 compose 가 알아서 내리지 않는다:
#   docker compose --profile '*' rm -sf <서비스명>
COMPOSE_PROFILES=${DEV_PROFILES}

# --- Ports ---
# 호스트 포트 바인드 주소. 127.0.0.1 = dev-server 밖에서 접근 불가.
# VPN(tailnet) 에서 포트로 직접 붙어야 하면 ${VPN_BIND_ADDR} (VPN 주소)
BIND_ADDR=${BIND_ADDR}
DEV_WEB_PORT=${DEV_WEB_PORT}
DEV_DB_PORT=${DEV_DB_PORT}
DEV_REDIS_PORT=${DEV_REDIS_PORT}

# --- Database (비어 있으면 compose 가 기동 거부) ---
DB_PASSWORD=${DB_PASSWORD}
DATABASE_URL=postgresql://${PROJECT_NAME}:${DB_PASSWORD}@db:5432/${PROJECT_NAME}_db?schema=public&connection_limit=10

# --- App ---
APP_URL=http://localhost:${DEV_WEB_PORT}
NODE_ENV=development

# --- Logging ---
LOG_LEVEL=INFO
LOG_DIR=/app/logs
EOF
    echo "  ✓ .env"

    cat > .env.production <<EOF
# === ${PROJECT_NAME} Production ===
# Generated by setup.sh — $(date +%Y-%m-%d)
# 이 파일이 prod 설정의 유일한 소스다. compose 파일은 수정하지 않는다.
# IMPORTANT: 배포 전에 R2 크레덴셜 등 빈 값을 채울 것

# --- Project ---
PROJECT_NAME=${PROJECT_NAME}
PROD_DEPLOY_PATH=${PROD_DEPLOY_PATH}

# --- Timezone (ADR-0042: .env.production 이 유일한 소스) ---
TZ=Asia/Seoul

# --- Compose 프로파일 (선택 서비스 on/off 스위치) ---
# 여기 나열된 프로파일의 서비스만 기동된다. 쉼표로 여러 개.
# 사용 가능: worker, redis, backup
# 값을 비우면 해당 서비스는 다음 배포에서 자동으로 중지·제거된다.
COMPOSE_PROFILES=${PROD_PROFILES}

# --- Ports ---
# 호스트 포트 바인드 주소 (ops-server NPM 은 ops-network 로 컨테이너에 직접 붙는다)
BIND_ADDR=127.0.0.1
PROD_WEB_PORT=${PROD_WEB_PORT}

# --- Database (비어 있으면 compose 가 기동 거부) ---
DB_PASSWORD=${PROD_DB_PASSWORD}
DATABASE_URL=postgresql://${PROJECT_NAME}:${PROD_DB_PASSWORD}@db:5432/${PROJECT_NAME}_db?schema=public&connection_limit=10

# --- App ---
DOMAIN=${DOMAIN}
APP_URL=https://${DOMAIN}
NODE_ENV=production

# --- Logging ---
LOG_LEVEL=INFO
LOG_DIR=/app/logs

# --- R2 Backup (COMPOSE_PROFILES 에 backup 이 있을 때만 사용) ---
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_ENDPOINT=
R2_BUCKET=${PROJECT_NAME}-backup
BACKUP_ENCRYPTION_KEY=
BACKUP_RETAIN_DAYS=30
BACKUP_CRON=0 3 * * *
EOF
    echo "  ✓ .env.production"

  else
    # internal — .env 하나가 전부다 (.env.production 없음)
    PROFILES=$(build_profiles "worker=$ENABLE_WORKER" "redis=$ENABLE_REDIS" "backup=$ENABLE_BACKUP")

    cat > .env <<EOF
# === ${PROJECT_NAME} — 업무도구 (HOSTING=internal, ADR-0065) ===
# Generated by setup.sh — $(date +%Y-%m-%d)
# 이 파일이 설정의 유일한 소스다. compose 파일은 수정하지 않는다.
# compose 의 web 은 운영 빌드다. host 에서 npm run dev 할 때는 .env.local (.env.local.example 참조)

# --- Project ---
PROJECT_NAME=${PROJECT_NAME}
# 호스팅 형태 — 파일 구성을 결정하므로 수동으로 바꾸지 않는다 (README 「호스팅 형태」)
HOSTING=internal
# 컨테이너 이름 = 접속 주소 https://<이름>.${DEV_DOMAIN} (NPM catch-all → :3000)
# 바꾸면 APP_URL 도 같이 바꾼다
WEB_CONTAINER=${WEB_CONTAINER}
EOF
    if [ -n "$TARGET" ]; then
      cat >> .env <<EOF
# 모노레포 하위 앱 — 레포 루트 기준 경로와 npm 워크스페이스 패키지명 (setup.sh --apply 가 사용)
MONOREPO_APP_DIR=${TARGET}
APP_PACKAGE=${APP_PACKAGE}
EOF
    fi
    cat >> .env <<EOF

# --- Timezone (ADR-0042: .env 가 유일한 소스) ---
TZ=Asia/Seoul

# --- Compose 프로파일 (선택 서비스 on/off 스위치) ---
# 사용 가능: worker, redis, backup
# 끈 서비스가 이미 떠 있다면 compose 가 알아서 내리지 않는다:
#   docker compose --profile '*' rm -sf <서비스명>
COMPOSE_PROFILES=${PROFILES}

# --- Ports ---
# 호스트 포트 바인드 주소. 127.0.0.1 = dev-server 밖에서 접근 불가 (접속은 NPM 경유).
# VPN(tailnet) 에서 포트로 직접 붙어야 하면 ${VPN_BIND_ADDR} (VPN 주소)
BIND_ADDR=${BIND_ADDR}
DEV_WEB_PORT=${DEV_WEB_PORT}
DEV_DB_PORT=${DEV_DB_PORT}
DEV_REDIS_PORT=${DEV_REDIS_PORT}

# --- Database (비어 있으면 compose 가 기동 거부) ---
DB_PASSWORD=${DB_PASSWORD}
# compose 안(web 컨테이너)용 — db:5432. host 의 npm run dev 는 .env.local 에서 덮는다
DATABASE_URL=postgresql://${PROJECT_NAME}:${DB_PASSWORD}@db:5432/${PROJECT_NAME}_db?schema=public&connection_limit=10

# --- App ---
# NODE_ENV 는 쓰지 않는다 — compose 가 production 을 주입하고, host 의 next dev 가 이 파일을
# 함께 읽으므로 여기에 두면 dev 서버가 production 으로 뜬다.
APP_URL=https://${WEB_CONTAINER}.${DEV_DOMAIN}

# --- Logging ---
LOG_LEVEL=INFO
LOG_DIR=/app/logs

# --- R2 Backup (COMPOSE_PROFILES 에 backup 이 있을 때만 사용. 비어 있으면 업로드 실패) ---
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_ENDPOINT=
R2_BUCKET=${PROJECT_NAME}-backup
BACKUP_ENCRYPTION_KEY=
BACKUP_RETAIN_DAYS=30
BACKUP_CRON=0 3 * * *
EOF
    echo "  ✓ .env  (internal — .env.production 은 만들지 않음)"
  fi
  umask "$OLD_UMASK"
fi

# ─────────────────────────────────────────────────────────────
# 3) APPLY — .env 를 다시 읽어 세팅을 실행한다.
#    위 변수들을 재사용하지 않는다. 여기서부터는 .env 가 진실이다.
# ─────────────────────────────────────────────────────────────

echo ""
echo "3/3  적용 — .env 기준으로 세팅"
echo "-------------------------------------------"

[ -f .env ] || die ".env 가 없습니다. 인자 없이 ./setup.sh 를 먼저 실행하세요."

PROJECT_NAME=$(env_get PROJECT_NAME .env)
HOSTING=$(env_get HOSTING .env); HOSTING="${HOSTING:-service}"   # 2026-10-12 이전 파생 프로젝트 = service
WEB_CONTAINER=$(env_get WEB_CONTAINER .env)
BIND_ADDR=$(env_get BIND_ADDR .env)
DEV_WEB_PORT=$(env_get DEV_WEB_PORT .env)
DEV_DB_PORT=$(env_get DEV_DB_PORT .env)
DEV_PROFILES=$(env_get COMPOSE_PROFILES .env)
APP_URL=$(env_get APP_URL .env)
MONOREPO_APP_DIR=$(env_get MONOREPO_APP_DIR .env)
APP_PACKAGE=$(env_get APP_PACKAGE .env)
PROD_PROFILES=$(env_get COMPOSE_PROFILES .env.production)
DOMAIN=$(env_get DOMAIN .env.production)

[ -n "$PROJECT_NAME" ] || die ".env 에 PROJECT_NAME 이 없습니다"
[[ "$PROJECT_NAME" =~ $RE_PROJECT ]] || die ".env 의 PROJECT_NAME='$PROJECT_NAME' — 소문자·숫자·-·_ 만"
[ -z "$WEB_CONTAINER" ] || [[ "$WEB_CONTAINER" =~ $RE_CONTAINER ]] || die ".env 의 WEB_CONTAINER='$WEB_CONTAINER' — 소문자·숫자·- 만"
[ -z "$APP_PACKAGE" ] || [[ "$APP_PACKAGE" =~ $RE_PACKAGE ]] || die ".env 의 APP_PACKAGE='$APP_PACKAGE' — @scope/name 형식"
case "$HOSTING" in service|internal) ;; *) die ".env 의 HOSTING='$HOSTING' — service 또는 internal" ;; esac
echo "  PROJECT_NAME=${PROJECT_NAME}  HOSTING=${HOSTING}${MONOREPO_APP_DIR:+  MONOREPO_APP_DIR=$MONOREPO_APP_DIR} (.env 에서 읽음)"

# 모노레포 — 레포 루트를 .env 의 경로로부터 역산하고 정합성을 확인한다
if [ -n "$MONOREPO_APP_DIR" ]; then
  [ "$HOSTING" = "internal" ] || die "모노레포 하위 앱은 HOSTING=internal 만 지원합니다"
  [ -n "$APP_PACKAGE" ] || die ".env 에 APP_PACKAGE 가 없습니다"
  case "$PWD" in */"$MONOREPO_APP_DIR") ;; *) die "현재 위치($PWD)가 MONOREPO_APP_DIR=$MONOREPO_APP_DIR 로 끝나지 않습니다" ;; esac
  REPO_ROOT="${PWD%/"$MONOREPO_APP_DIR"}"
  check_target "$MONOREPO_APP_DIR" "$REPO_ROOT"
  [ "$(realpath -m "$REPO_ROOT/$MONOREPO_APP_DIR")" = "$(pwd -P)" ] || die "MONOREPO_APP_DIR 가 현재 앱 디렉터리로 해석되지 않습니다"
  command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1 || die "모노레포 모드는 host 에 node·npm 이 필요합니다"
  echo "  레포 루트: ${REPO_ROOT}"
fi
PKG_NAME="${APP_PACKAGE:-$PROJECT_NAME}"

# 플레이스홀더 치환 — 이미 치환된 상태면 건너뛴다 (재실행 안전)
if grep -q "__PROJECT_NAME__" package.json src/app/layout.tsx src/app/page.tsx 2>/dev/null; then
  sed -i "s|\"__PROJECT_NAME__\"|\"${PKG_NAME}\"|g" package.json
  [ -f package-lock.json ] && sed -i "s|\"__PROJECT_NAME__\"|\"${PKG_NAME}\"|g" package-lock.json
  sed -i "s|__PROJECT_NAME__|${PROJECT_NAME}|g" src/app/layout.tsx src/app/page.tsx
  echo "  ✓ __PROJECT_NAME__ → ${PROJECT_NAME} (package.json name: ${PKG_NAME})"
else
  CUR=$(grep -m1 '"name"' package.json | cut -d'"' -f4)
  if [ "$CUR" != "$PKG_NAME" ]; then
    echo "  ⚠ package.json 은 '${CUR}', .env 기준은 '${PKG_NAME}' 입니다."
    echo "    플레이스홀더가 이미 치환되어 --apply 로는 이름을 바꿀 수 없습니다. 수동 확인 필요."
  else
    echo "  ✓ 플레이스홀더 치환 완료 상태"
  fi
fi

# 호스팅 형태 구체화 — setup-templates/ 가 남아 있으면 최초 적용이다 (적용 후 삭제)
if [ -d setup-templates ]; then
  if [ "$HOSTING" = "internal" ]; then
    if [ -n "$MONOREPO_APP_DIR" ]; then
      DEPTH=$(awk -F/ '{print NF}' <<< "$MONOREPO_APP_DIR")
      REPO_REL=$(printf '../%.0s' $(seq 1 "$DEPTH")); REPO_REL="${REPO_REL%/}"
      BUILD_CONTEXT="$REPO_REL"
      DOCKERFILE="${MONOREPO_APP_DIR}/Dockerfile.prod"
      CTX_DESC="레포 루트 (compose: context ${REPO_REL}). 무시 목록은 옆의 Dockerfile.prod.dockerignore"
      COPY_MANIFESTS="COPY package.json package-lock.json ./
COPY ${MONOREPO_APP_DIR}/package.json ${MONOREPO_APP_DIR}/"
      NPM_CI="npm ci -w ${APP_PACKAGE} --include-workspace-root"
      APP_REL="${MONOREPO_APP_DIR}/"; APP_REL_DIR="${MONOREPO_APP_DIR}"
      APP_SRC="/repo/${MONOREPO_APP_DIR}"; APP_DST="/app/${MONOREPO_APP_DIR}"
    else
      BUILD_CONTEXT="."; DOCKERFILE="Dockerfile.prod"
      CTX_DESC="앱 디렉터리 (.). 무시 목록은 .dockerignore"
      COPY_MANIFESTS="COPY package.json package-lock.json ./"
      NPM_CI="npm ci"
      APP_REL=""; APP_REL_DIR="."
      APP_SRC="/repo"; APP_DST="/app"
    fi

    render setup-templates/internal/docker-compose.yml docker-compose.yml \
      __BUILD_CONTEXT__ "$BUILD_CONTEXT" __DOCKERFILE__ "$DOCKERFILE"
    render setup-templates/internal/Dockerfile.prod Dockerfile.prod \
      __PROJECT_NAME__ "$PROJECT_NAME" __BUILD_CONTEXT_DESC__ "$CTX_DESC" \
      __COPY_MANIFESTS__ "$COPY_MANIFESTS" __NPM_CI__ "$NPM_CI" \
      __APP_REL_DIR__ "$APP_REL_DIR" __APP_REL__ "$APP_REL" \
      __APP_SRC__ "$APP_SRC" __APP_DST__ "$APP_DST"
    echo "  ✓ docker-compose.yml · Dockerfile.prod → 업무도구 형태 (web = 운영 빌드, uid 1000)"
    if [ -n "$MONOREPO_APP_DIR" ]; then
      render setup-templates/monorepo/Dockerfile.prod.dockerignore Dockerfile.prod.dockerignore \
        __APP_DIR__ "$MONOREPO_APP_DIR"
      render setup-templates/monorepo/next.config.ts next.config.ts \
        __APP_DIR__ "$MONOREPO_APP_DIR" __REPO_REL__ "$REPO_REL"
      echo "  ✓ Dockerfile.prod.dockerignore (허용 목록) · next.config.ts (outputFileTracingRoot=${REPO_REL})"
    fi
    # internal 에는 ops-server 배포·dev 이미지가 없다 (CI build-only 워크플로우는 유지)
    for f in docker-compose.prod.yml docs/deploy/env.production.example .github/workflows/deploy.yml Dockerfile; do
      [ -e "$f" ] && rm -f "$f" && echo "  ✓ 제거: $f"
    done
  fi
  rm -rf setup-templates
  echo "  ✓ setup-templates/ 정리 (호스팅 형태 확정)"
else
  if [ "$HOSTING" = "internal" ] && ! grep -q "HOSTING=internal\|ADR-0065" docker-compose.yml 2>/dev/null; then
    echo "  ⚠ HOSTING=internal 인데 docker-compose.yml 이 업무도구 형태가 아닙니다 (호스팅 형태는 최초 setup 에서만 정해진다)"
  elif [ "$HOSTING" = "service" ] && grep -q "ADR-0065" docker-compose.yml 2>/dev/null; then
    echo "  ⚠ HOSTING=service 인데 docker-compose.yml 이 업무도구 형태입니다 (호스팅 형태는 최초 setup 에서만 정해진다)"
  else
    echo "  ✓ 호스팅 형태 확정 상태 (${HOSTING})"
  fi
fi

# 모노레포 — 루트 workspaces 등록 · React 버전 정렬 · 루트 lockfile 동기화 (매 적용마다, 멱등)
if [ -n "$MONOREPO_APP_DIR" ]; then
  if [ -f package-lock.json ]; then
    rm -f package-lock.json
    echo "  ✓ 앱 package-lock.json 제거 (워크스페이스는 루트 lockfile 하나로 관리)"
  fi
  [ -d .github ] && echo "  ⚠ $MONOREPO_APP_DIR/.github 는 GitHub 이 읽지 않습니다 — 워크플로우는 레포 루트 .github/ 에 둘 것"
  [ -d .git ] && echo "  ⚠ $MONOREPO_APP_DIR/.git 이 있습니다 — 중첩 레포. 레포 루트에서 관리하려면 제거할 것"

  node - "$REPO_ROOT" "$MONOREPO_APP_DIR" <<'JS'
const fs = require("fs"), path = require("path");
const [root, appDir] = process.argv.slice(2);
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const indentOf = (f) => (fs.readFileSync(f, "utf8").match(/^\{\n([ \t]+)"/) || [, "  "])[1];
const write = (f, obj, indent = "  ") => fs.writeFileSync(f, JSON.stringify(obj, null, indent) + "\n");
const globRe = (p) => new RegExp("^" + p.replace(/\/+$/, "").split("**").map(s => s.split("*").map(t => t.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*")).join(".*") + "$");

// 1) 루트 package.json workspaces 에 앱 경로 등록 (없으면 루트 package.json 생성)
const rootPkgPath = path.join(root, "package.json");
let rootPkg, indent = "  ";
if (fs.existsSync(rootPkgPath)) {
  rootPkg = read(rootPkgPath); indent = indentOf(rootPkgPath);
} else {
  rootPkg = { name: path.basename(root).toLowerCase().replace(/[^a-z0-9._-]+/g, "-"), private: true };
  console.log(`  ✓ 루트 package.json 생성`);
}
const ws = Array.isArray(rootPkg.workspaces) ? rootPkg.workspaces : rootPkg.workspaces?.packages;
let changed = !fs.existsSync(rootPkgPath);
if (!ws) {
  rootPkg.workspaces = [appDir]; changed = true;
  console.log(`  ✓ 루트 package.json workspaces 추가: ["${appDir}"]`);
} else if (!ws.some((p) => globRe(p).test(appDir))) {
  ws.push(appDir); changed = true;
  console.log(`  ✓ 루트 package.json workspaces 에 "${appDir}" 추가`);
} else {
  console.log(`  ✓ 루트 workspaces 가 ${appDir} 를 포함함`);
}
if (changed) write(rootPkgPath, rootPkg, indent);

// 2) React 버전 정렬 — 루트·다른 워크스페이스에 react 가 있으면 앱을 같은 버전으로 고정한다.
//    next 가 루트로 호이스팅되면 루트의 react 를 잡는다. 앱이 다른 react 를 쓰면 빌드 중
//    프리렌더(/404)에서 useContext null 로 실패한다 (React 이중 로드).
const patterns = (Array.isArray(rootPkg.workspaces) ? rootPkg.workspaces : rootPkg.workspaces?.packages) || [];
const dirs = new Set();
for (const p of patterns) {
  const clean = p.replace(/\/+$/, "");
  if (!clean.includes("*")) { dirs.add(clean); continue; }
  const m = clean.match(/^([^*]*)\/\*$/);
  if (!m) { console.log(`  ⚠ workspaces 패턴 "${p}" 는 React 검사에서 건너뜀 (지원: dir, dir/*)`); continue; }
  const base = path.join(root, m[1]);
  if (fs.existsSync(base)) for (const d of fs.readdirSync(base)) dirs.add(`${m[1]}/${d}`);
}
dirs.delete(appDir);
const sources = [];
const depOf = (pkg, n) => pkg.dependencies?.[n] ?? pkg.devDependencies?.[n] ?? pkg.peerDependencies?.[n];
if (depOf(rootPkg, "react")) sources.push(`package.json (react ${depOf(rootPkg, "react")})`);
for (const d of dirs) {
  const f = path.join(root, d, "package.json");
  if (!fs.existsSync(f)) continue;
  const v = depOf(read(f), "react");
  if (v) sources.push(`${d}/package.json (react ${v})`);
}
if (sources.length) {
  const lockPath = path.join(root, "package-lock.json");
  const lock = fs.existsSync(lockPath) ? read(lockPath) : null;
  const exact = (n) => {
    const e = lock?.packages?.[`node_modules/${n}`];
    if (e?.version) return e.version;
    const spec = sources.map((s) => s.match(/react (\S+)\)$/)[1]).find((v) => /^[\^~]?\d+\.\d+\.\d+$/.test(v));
    return spec ? spec.replace(/^[\^~]/, "") : null;
  };
  const appPkgPath = path.join(root, appDir, "package.json");
  const app = read(appPkgPath);
  const want = { react: exact("react"), "react-dom": exact("react-dom") ?? exact("react") };
  if (!want.react) {
    console.log(`  ⚠ 레포에 react 가 이미 있으나 정확한 버전을 알 수 없습니다 (${sources.join(", ")}). 앱의 react·react-dom 을 수동으로 맞출 것`);
  } else {
    let pinned = false;
    for (const n of ["react", "react-dom"]) {
      if (app.dependencies?.[n] !== want[n]) { app.dependencies[n] = want[n]; pinned = true; }
    }
    if (pinned) {
      write(appPkgPath, app);
      console.log(`  ⚠ 레포에 react 가 이미 있습니다: ${sources.join(", ")}`);
      console.log(`    → 앱의 react·react-dom 을 ${want.react} / ${want["react-dom"]} 로 고정 (React 이중 로드 방지)`);
      console.log(`    @types/react·@types/react-dom 도 같은 메이저·마이너로 맞출 것. 레포의 react 를 올릴 때 이 앱도 함께 올린다`);
    } else {
      console.log(`  ✓ react ${want.react} — 레포의 react 와 일치`);
    }
  }
}
JS

  # 루트 lockfile 에 앱을 반영한다 — Dockerfile.prod 의 npm ci -w 는 lockfile 이 앱을 알아야 동작한다
  echo "  … 루트 package-lock.json 동기화 (npm install --package-lock-only)"
  if (cd "$REPO_ROOT" && npm install --package-lock-only --ignore-scripts --no-audit --no-fund >/dev/null); then
    echo "  ✓ 루트 package-lock.json 동기화"
  else
    echo "  ⚠ lockfile 동기화 실패 — 레포 루트에서 npm install 을 실행할 것 (docker 빌드의 npm ci 가 실패한다)"
  fi
fi

# internal — host npm run dev 용 안내 파일 (매 적용마다 .env 기준으로 재생성)
if [ "$HOSTING" = "internal" ]; then
  DB_HOST_ADDR="${BIND_ADDR:-127.0.0.1}"; [ "$DB_HOST_ADDR" = "0.0.0.0" ] && DB_HOST_ADDR="127.0.0.1"
  if [ -n "$MONOREPO_APP_DIR" ]; then
    INSTALL_HINT="npm install                   (레포 루트에서 — 워크스페이스 전체 설치)"
  else
    INSTALL_HINT="npm install"
  fi
  cat > .env.local.example <<EOF
# === host 에서 npm run dev 할 때 (setup.sh --apply 가 .env 기준으로 재생성) ===
#   cp .env.local.example .env.local && chmod 600 .env.local   → <...> 를 채운다
#
# compose 의 web 은 운영 빌드(hot reload 없음)라 개발은 host 의 next dev 로 한다.
# Next.js 는 .env 와 .env.local 을 함께 읽고 .env.local 이 우선한다. .env 의 DATABASE_URL 은
# 컨테이너용(db:5432)이므로 여기서 host 에서 닿는 주소로 덮는다.
#
#   ${INSTALL_HINT}
#   docker compose up -d db
#   npm run dev -- -p <포트>       compose web 이 ${DEV_WEB_PORT} 를 쓰고 있으면 다른 포트로
#
# Prisma CLI 는 .env.local 을 읽지 않는다 (.env 만 읽음 → db:5432 로 붙으려다 실패). host 에서는:
#   DATABASE_URL="\$(grep -m1 '^DATABASE_URL=' .env.local | cut -d= -f2- | tr -d '"')" npx prisma migrate dev
#
# \`\$\` 가 들어간 값(bcrypt 해시 등): @next/env(dotenv-expand)는 작은따옴표 안의 \$ 도 치환한다.
# 이 파일에서는 \\\$ 로 이스케이프한다. 반대로 .env(compose env_file)에서는 작은따옴표로 감싸고 이스케이프하지 않는다.

DATABASE_URL="postgresql://${PROJECT_NAME}:<.env 의 DB_PASSWORD>@${DB_HOST_ADDR}:${DEV_DB_PORT}/${PROJECT_NAME}_db?schema=public&connection_limit=10"
APP_URL=http://localhost:<포트>
EOF
  echo "  ✓ .env.local.example (host npm run dev 안내 — DB ${DB_HOST_ADDR}:${DEV_DB_PORT})"

  EXPECT_URL="https://${WEB_CONTAINER}.${DEV_DOMAIN}"
  [ -n "$WEB_CONTAINER" ] || echo "  ⚠ .env 에 WEB_CONTAINER 가 없습니다 — 컨테이너 이름이 PROJECT_NAME 으로 정해집니다"
  if [ -n "$WEB_CONTAINER" ] && [ "$APP_URL" != "$EXPECT_URL" ]; then
    echo "  ⚠ APP_URL=${APP_URL} — WEB_CONTAINER 기준이면 ${EXPECT_URL}"
  fi
  case ",$DEV_PROFILES," in
    *,backup,*)
      [ -n "$(env_get R2_ACCESS_KEY_ID .env)" ] || echo "  ⚠ backup 프로파일이 켜져 있으나 R2_* 가 비어 있습니다 — 채우기 전까지 업로드 실패" ;;
  esac
fi

# 컨테이너(uid 1000)가 쓰는 로그 디렉터리를 미리 만든다 — 없으면 docker 가 root 소유로 만든다
mkdir -p logs

chmod +x scripts/*.sh 2>/dev/null || true
[ -d backup ] && chmod +x backup/*.sh 2>/dev/null || true

chmod 600 .env 2>/dev/null || true
[ -f .env.production ] && chmod 600 .env.production 2>/dev/null || true
echo "  ✓ chmod 600 .env$([ -f .env.production ] && echo ' .env.production')"

# 활성 서비스 확인 — .env 의 COMPOSE_PROFILES 가 실제로 어떻게 해석되는지 보여준다
if command -v docker >/dev/null 2>&1; then
  DEV_SVC=$(docker compose config --services 2>/dev/null | sort | tr '\n' ' ' || true)
  [ -n "$DEV_SVC" ] && echo "  ✓ 활성 서비스: ${DEV_SVC}"
fi

echo ""
echo "============================================"
echo "  Setup complete"
echo "============================================"
echo ""
echo "  Project        : ${PROJECT_NAME}  (HOSTING=${HOSTING})"
if [ "$HOSTING" = "service" ]; then
  echo "  Domain         : ${DOMAIN:-(미설정)}"
  echo "  Dev URL        : http://${BIND_ADDR:-127.0.0.1}:${DEV_WEB_PORT}"
  echo "  dev  프로파일  : ${DEV_PROFILES:-(없음)}"
  echo "  prod 프로파일  : ${PROD_PROFILES:-(없음)}"
  echo ""
  echo "  설정 변경은 .env / .env.production 을 고친 뒤:"
  echo "    ./setup.sh --apply      (파일 세팅 재적용)"
  echo "    docker compose up -d    (서비스 반영)"
else
  echo "  URL            : https://${WEB_CONTAINER:-$PROJECT_NAME}.${DEV_DOMAIN}  (tailnet, NPM catch-all)"
  echo "  Local          : http://${BIND_ADDR:-127.0.0.1}:${DEV_WEB_PORT}"
  [ -n "$MONOREPO_APP_DIR" ] && echo "  Package        : ${APP_PACKAGE}  (${MONOREPO_APP_DIR})"
  echo "  프로파일       : ${DEV_PROFILES:-(없음)}"
  echo ""
  echo "  기동:       docker compose up -d --build"
  echo "  코드 반영:  docker compose up -d --build --no-deps web"
  echo "  개발:       host 에서 npm run dev (.env.local.example 참조)"
fi
echo ""

# ─────────────────────────────────────────────────────────────
# git init — 대화형 최초 실행에서, 아직 git 레포가 아닐 때만 제안
# 모노레포 하위 앱·비대화 모드에서는 하지 않는다.
# ─────────────────────────────────────────────────────────────

if [ "$MODE" = "interactive" ] && [ -z "$MONOREPO_APP_DIR" ] && [ -d .git ]; then
  # clone 으로 받아온 경우 boilerplate 의 히스토리·remote 가 그대로 남는다.
  # 이대로 두면 신규 프로젝트에서 push 했을 때 boilerplate 레포로 간다.
  ORIGIN=$(git remote get-url origin 2>/dev/null || echo "")
  case "$ORIGIN" in
    *boilerplate*)
      echo "  ⚠ origin 이 boilerplate 를 가리킵니다: $ORIGIN"
      echo "    이 상태로 push 하면 boilerplate 레포에 들어갑니다."
      if [ "$NONINTERACTIVE" = "1" ]; then
        echo "    (비대화 모드: 자동 처리하지 않음 — .git 을 직접 정리할 것)"
      else
        read -r -p "  .git 을 지우고 새 레포로 초기화할까요? [y/N] " ans || ans=""
        case "$ans" in [yY]*) rm -rf .git; echo "  ✓ 기존 .git 제거" ;; esac
      fi
      ;;
  esac
fi

if [ "$MODE" = "interactive" ] && [ -z "$MONOREPO_APP_DIR" ] && [ "$NONINTERACTIVE" != "1" ] && [ ! -d .git ]; then
  read -r -p "  git 레포로 초기화할까요? [y/N] " ans || ans=""
  case "$ans" in
    [yY]*)
      git init -q
      git add -A
      git commit -q -m "Initial project setup: ${PROJECT_NAME}

Generated from kennycompany-ai/boilerplate-nextjs (HOSTING=${HOSTING})
- Next.js + Prisma + PostgreSQL + Docker
- 선택 서비스는 .env 의 COMPOSE_PROFILES 로 제어 (dev: ${DEV_PROFILES:-none} / prod: ${PROD_PROFILES:-none})"
      echo "  ✓ git 초기화 + 최초 커밋"
      ;;
    *) echo "  건너뜀." ;;
  esac
fi
