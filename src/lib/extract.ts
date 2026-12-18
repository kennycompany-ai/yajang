// 조례 조문 → 판정 규칙 초안 추출 (LLM). 결과는 「초안」이며 담당자 확인 전에는 판정에 반영하지 않는다.

export type Rule = { zone: string; start: string; end: string; quote: string };
export type Draft = {
  applies_to: string; // 적용 대상 (예: 옥외영업 신고를 한 영업장)
  applies_quote: string;
  rules: Rule[];
  unclear: string[]; // 조문만으로 확정 못 하는 점
  model: string;
  at: string; // 추출 시각 (KST)
};

const PROMPT = (name: string, articles: string[]) => `너는 지방자치단체 조례를 판정 규칙으로 옮기는 보조자다.
아래 조례 조문에서 「옥외영업을 금지하는 지역(용도지역)과 시간」 규칙만 뽑아라.
규칙마다 근거가 된 조문 구절을 원문 그대로 quote 에 넣어라. 원문에 없는 내용은 만들지 마라.
요일·계절·행사 예외, 시설기준처럼 시간 규칙이 아닌데 판정에 영향을 줄 수 있는 점, 조문만으로 확정할 수 없는 점은 unclear 에 짧게 적어라.
시각은 HH:MM 24시간 형식, 다음날로 넘어가면 end 에 그대로(예: 07:00) 적는다.

JSON 으로만 답하라:
{"applies_to": "...", "applies_quote": "...", "rules": [{"zone": "일반주거지역", "start": "23:00", "end": "07:00", "quote": "..."}], "unclear": ["..."]}

조례: ${name}
${articles.join("\n")}`;

export async function extractRules(name: string, articles: string[]): Promise<Draft> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY 미설정");
  const model = "gemini-flash-latest";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: PROMPT(name, articles) }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0 },
    }),
    signal: AbortSignal.timeout(40000),
  });
  if (!res.ok) throw new Error(`LLM 호출 실패 ${res.status}`);
  const j = await res.json();
  const text: string = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  const d = JSON.parse(text);
  const at = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(new Date());
  return {
    applies_to: String(d.applies_to ?? ""),
    applies_quote: String(d.applies_quote ?? ""),
    rules: Array.isArray(d.rules)
      ? d.rules.map((r: Rule) => ({ zone: String(r.zone), start: String(r.start), end: String(r.end), quote: String(r.quote) }))
      : [],
    unclear: Array.isArray(d.unclear) ? d.unclear.map(String) : [],
    model,
    at,
  };
}

/** 원문 대조 — quote 가 조문 원문에 그대로 있는지 (공백 무시) */
export function quoteFound(quote: string, articles: string[]): boolean {
  const n = (s: string) => s.replace(/\s+/g, "");
  const q = n(quote);
  if (q.length === 0) return false;
  if (articles.some((a) => n(a).includes(q))) return true;
  // AI 가 「제6조(영업제한) ② …」처럼 조 제목과 항 하나를 이어 붙여 인용한 경우 — 같은 조 안에 그 항이 있으면 원문에 있음
  const m = q.match(/^(제\d+조(?:의\d+)?\([^)]*\))(.+)$/);
  return !!m && articles.some((a) => n(a).startsWith(m[1]) && n(a).includes(m[2]));
}

/** 시험 판정 — 용도지역 목록에 규칙 zone 이 들어 있으면 그 규칙 적용 (예: 「일반주거지역」 ⊂ 「제2종일반주거지역」) */
export function judge(zones: string[], rules: Rule[]): { rule: Rule | null; text: string } {
  const z = zones.join(" ");
  const hit = rules.find((r) => r.zone && z.includes(r.zone.replace(/\s+/g, "")));
  if (hit) return { rule: hit, text: `${hit.start} ~ 다음날 ${hit.end} 옥외영업 금지` };
  return { rule: null, text: "이 조례의 시간 제한 없음" };
}
