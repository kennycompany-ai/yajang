#!/usr/bin/env node
// REQ 커버리지 — 테스트 파일의 REQ ID 를 모아 requirements.md 대비 보고한다 (ob-spec-to-project v2 템플릿, 94 파일럿에서 일반화).
//
//   node scripts/req-coverage.mjs                    docs/specs/*/requirements.md 전부
//   node scripts/req-coverage.mjs docs/specs/m1      특정 마일스톤만
//   node scripts/req-coverage.mjs --strict           미커버 REQ 또는 passes:false 슬라이스가 있으면 exit 1 (P5 수렴용)
//
// 정의: requirements.md 의 `**REQ-XXX**` (굵게) 만 정의로 센다. 본문 언급은 정의가 아니다.
// 테스트 파일: *.test.* / *.spec.* (ts·tsx·js·mjs) · test_*.py · *_test.py · tests/ 아래 *.py
// features.json 이 있으면 passes:false 슬라이스와 gaps 도 함께 보고한다.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const args = process.argv.slice(2);
const STRICT = args.includes("--strict");
const specArg = args.find((a) => !a.startsWith("--"));

// data: compose DB bind mount(postgres 소유라 읽기 불가 — 파일럿 S-04) · fixtures: 레거시 데이터 사본
const SKIP = new Set(["node_modules", ".git", "dist", ".next", "out", "build", "coverage", "fixtures", ".venv", "venv",
  "__pycache__", "data", "test-results", "playwright-report", "blob-report"]);
const RE = /REQ-[A-Z0-9]+/g;

const isTest = (rel) =>
  /\.(test|spec)\.(ts|tsx|js|jsx|mjs|cjs)$/.test(rel) ||
  /(^|\/)test_[^/]*\.py$/.test(rel) || /_test\.py$/.test(rel) ||
  (/(^|\/)tests\//.test(rel) && rel.endsWith(".py"));

function* walk(dir) {
  let names;
  try { names = readdirSync(dir); } catch { return; } // 권한 없는 폴더는 건너뜀
  for (const name of names) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) yield* walk(p);
    else yield p;
  }
}

// requirements 문서 찾기
const specsRoot = join(ROOT, "docs/specs");
const reqDocs = specArg
  ? [join(ROOT, specArg, specArg.endsWith(".md") ? "" : "requirements.md")]
  : existsSync(specsRoot)
    ? readdirSync(specsRoot).map((d) => join(specsRoot, d, "requirements.md")).filter(existsSync)
    : [];
if (!reqDocs.length || !reqDocs.every(existsSync)) {
  console.error(`requirements.md 를 찾지 못함: ${specArg ?? "docs/specs/*/requirements.md"}`);
  process.exit(STRICT ? 1 : 0);
}

const defined = [...new Set(reqDocs.flatMap((f) =>
  [...readFileSync(f, "utf8").matchAll(/\*\*(REQ-[A-Z0-9]+)\*\*/g)].map((m) => m[1])))];

const covered = new Map();
for (const p of walk(ROOT)) {
  const rel = relative(ROOT, p).split("\\").join("/");
  if (!isTest(rel)) continue;
  for (const id of readFileSync(p, "utf8").match(RE) ?? []) {
    if (!covered.has(id)) covered.set(id, new Set());
    covered.get(id).add(rel);
  }
}

const hit = defined.filter((id) => covered.has(id));
const missing = defined.filter((id) => !covered.has(id));
const unknown = [...covered.keys()].filter((id) => !defined.includes(id));

console.log(`REQ coverage: ${hit.length}/${defined.length}  (${reqDocs.map((f) => relative(ROOT, f)).join(", ")})`);
for (const id of hit) console.log(`  ✔ ${id}  ${[...covered.get(id)].join(", ")}`);
if (missing.length) console.log(`missing (${missing.length}): ${missing.join(" ")}`);
if (unknown.length) console.log(`테스트에만 있는 미정의 ID: ${unknown.join(" ")}`);

// 슬라이스 상태
let open = [];
const fj = join(ROOT, "docs/features.json");
if (existsSync(fj)) {
  const features = JSON.parse(readFileSync(fj, "utf8"));
  open = features.filter((f) => !f.passes);
  console.log(`slices: ${features.length - open.length}/${features.length} passes`);
  for (const f of open) console.log(`  ✘ ${f.id} ${f.title}`);
  for (const f of features) for (const g of f.gaps ?? []) console.log(`  gap ${f.id}: ${g}`);
}

process.exit(STRICT && (missing.length || open.length) ? 1 : 0);
