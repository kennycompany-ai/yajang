// 저장용 추출 결과 생성 — 화면이 먼저 보여 줄 「저장된 추출 초안」. 실행: GEMINI_API_KEY=... npx tsx scripts/extract-saved.ts
import { writeFileSync, readFileSync } from "node:fs";
import { extractRules } from "../src/lib/extract";

const ords = JSON.parse(readFileSync("src/data/rules/ordinances.json", "utf-8"));
const out: Record<string, unknown> = {};
for (const k of Object.keys(ords)) {
  const o = ords[k].ordin;
  out[k] = await extractRules(o.name, o.articles);
  console.log(k, JSON.stringify(out[k]).slice(0, 400));
}
writeFileSync("src/data/rules/saved-drafts.json", JSON.stringify(out, null, 1));
