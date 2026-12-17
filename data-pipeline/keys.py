"""API 키 읽기 — 환경변수 먼저, 없으면 키 파일(DATA_ENV_FILE, 기본 레포 루트 .env)에서. 키는 저장·출력하지 않는다."""
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")


def api_key(name):
    if os.environ.get(name):
        return os.environ[name].strip()
    path = os.environ.get("DATA_ENV_FILE") or os.path.join(ROOT, ".env")
    if os.path.exists(path):
        for line in open(path, encoding="utf-8"):
            if line.startswith(name + "="):
                v = line.split("=", 1)[1].strip().strip('"').strip("'")
                if v:
                    return v
    raise SystemExit(f"{name} 없음 — 환경변수로 주거나 DATA_ENV_FILE(기본 .env)에 적으세요")
