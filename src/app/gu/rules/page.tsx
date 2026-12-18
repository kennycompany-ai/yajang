import Link from "next/link";
import "../stack.css";
import ReExtract from "@/components/ReExtract";
import ords from "@/data/rules/ordinances.json";
import saved from "@/data/rules/saved-drafts.json";
import { judge, quoteFound, type Rule } from "@/lib/extract";

type Ord = {
  gu: string;
  ordin: { name: string; url: string; no: string; dept: string; articles: string[] };
  examples: { id: string; name: string; biz: string; addr: string; jibun: string; zones: string[] }[];
  examples_source: { licensed: string; zoning: string } | null;
};
const ORDS = ords as unknown as Record<string, Ord>;
const SAVED = saved as unknown as Record<string, { applies_to: string; applies_quote: string; rules: Rule[]; unclear: string[]; model: string; at: string }>;

// 남현동 판정 엔진에 손으로 넣어 둔 관악구 규칙 — AI 초안과 맞는지 대조용
const GWANAK_ENGINE: Rule[] = [
  { zone: "일반주거지역", start: "23:00", end: "07:00", quote: "" },
  { zone: "전용주거지역", start: "22:00", end: "06:00", quote: "" },
];

export default async function RulesPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const gu = sp.gu === "gwanak" ? "gwanak" : "junggu";
  const o = ORDS[gu];
  const draft = SAVED[gu];
  const edited = sp.tested === "1";
  // 담당자가 고친 규칙 (GET 파라미터) — 승인 전 시험 판정에만 쓴다
  const rules: Rule[] = draft.rules.map((r, i) => ({
    zone: sp[`z${i}`] ?? r.zone,
    start: sp[`s${i}`] ?? r.start,
    end: sp[`e${i}`] ?? r.end,
    quote: r.quote,
  }));
  const changed = rules.some((r, i) => r.zone !== draft.rules[i].zone || r.start !== draft.rules[i].start || r.end !== draft.rules[i].end);

  return (
    <main className="wrap">
      <h1>조례 → 규칙 변환 시험 (AI)</h1>
      <p className="lead">
        조례 원문을 AI가 판정 규칙 <b>초안</b>으로 옮기고, 담당자가 원문과 대조·수정한 뒤 예시 가게로 시험합니다.
        승인 전에는 실제 판정에 반영하지 않습니다.
      </p>
      <div className="row">
        <Link className={`btn ${gu === "junggu" ? "primary" : "ghost"}`} href="/gu/rules?gu=junggu">중구 (새로 붙이기)</Link>
        <Link className={`btn ${gu === "gwanak" ? "primary" : "ghost"}`} href="/gu/rules?gu=gwanak">관악구 (지금 엔진과 대조)</Link>
      </div>

      <div className="grid2">
        <div className="card">
          <h3>① 조례 원문</h3>
          <p className="muted"><a href={o.ordin.url} target="_blank" rel="noreferrer">{o.ordin.name}</a> · {o.ordin.no} · {o.ordin.dept} · 국가법령정보센터</p>
          {o.ordin.articles.map((a, i) => (
            <div key={i} className="quote">{a}</div>
          ))}
        </div>
        <div className="card">
          <h3>② AI 추출 초안</h3>
          <p className="muted">저장된 추출 결과 · {draft.model} · {draft.at}</p>
          <p><b>적용 대상</b> {draft.applies_to}</p>
          <table className="stack">
            <thead><tr><th>지역</th><th>금지 시간</th><th>원문 대조</th></tr></thead>
            <tbody>
              {draft.rules.map((r, i) => (
                <tr key={i}>
                  <td data-th="지역">{r.zone}</td>
                  <td data-th="금지 시간">{r.start} ~ 다음날 {r.end}</td>
                  <td data-th="원문 대조">{quoteFound(r.quote, o.ordin.articles) ? "✓ 원문에 있음" : "⚠ 원문에서 못 찾음"}<div className="muted">「{r.quote}」</div></td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3>AI가 확정하지 않은 것</h3>
          <ul>
            {draft.unclear.map((u) => <li key={u} className="muted">{u}</li>)}
          </ul>
          <ReExtract gu={gu} saved={draft.rules} />
        </div>
      </div>

      <h2>③ 담당자 확인 — 고쳐서 시험해 보기</h2>
      <form className="card" method="get" action="/gu/rules">
        <input type="hidden" name="gu" value={gu} />
        <input type="hidden" name="tested" value="1" />
        {rules.map((r, i) => (
          <div key={i} className="row">
            <input type="text" name={`z${i}`} defaultValue={r.zone} aria-label="지역" />
            <input type="text" name={`s${i}`} defaultValue={r.start} aria-label="시작" />
            <span>~</span>
            <input type="text" name={`e${i}`} defaultValue={r.end} aria-label="끝" />
          </div>
        ))}
        <button className="btn primary" type="submit">승인 전 시험 판정</button>
        {edited && changed && <p className="muted">초안과 다른 값으로 시험 중입니다.</p>}
      </form>

      <h2>④ 시험 판정 {gu === "junggu" ? "— 중구 예시 가게" : "— 지금 남현동 엔진과 비교"}</h2>
      <div className="warn">승인 전 시험입니다. 실제 사장님 화면 판정에는 반영되지 않습니다.</div>
      {gu === "junggu" ? (
        <div className="grid2">
          {o.examples.map((e) => {
            const before = judge(e.zones, draft.rules);
            const after = judge(e.zones, rules);
            return (
              <div className="card" key={e.id}>
                <div className="big">{e.name}</div>
                <p className="muted">{e.biz} · {e.addr}</p>
                <p className="muted">용도지역 {e.zones.join(" · ")} (건축물대장)</p>
                <p>{after.text}</p>
                {changed && before.text !== after.text && <p className="muted">초안 그대로라면: {before.text}</p>}
                <p className="muted">옥외영업을 할 수 있는지(신고·시설기준 별표 1·2)는 별도 확인</p>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card">
          <table>
            <thead><tr><th>지역</th><th>AI 초안(고친 값)</th><th>지금 엔진</th><th>일치</th></tr></thead>
            <tbody>
              {GWANAK_ENGINE.map((g) => {
                const r = rules.find((x) => x.zone === g.zone);
                const ok = r && r.start === g.start && r.end === g.end;
                return (
                  <tr key={g.zone}>
                    <td data-th="지역">{g.zone}</td>
                    <td data-th="AI 초안(고친 값)">{r ? `${r.start} ~ ${r.end}` : "없음"}</td>
                    <td data-th="지금 엔진">{g.start} ~ {g.end}</td>
                    <td data-th="일치">{ok ? "✓" : "✗ 다름"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="muted">관악구는 남현동 191곳 판정에 쓰는 규칙을 손으로 넣어 두었습니다. AI 초안이 같은 규칙을 냈는지 대조합니다.</p>
        </div>
      )}
      {o.examples_source && (
        <p className="foot">예시 가게 데이터: {o.examples_source.licensed} · {o.examples_source.zoning}</p>
      )}
    </main>
  );
}
