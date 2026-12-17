"use client";
// 「다시 추출」 버튼 — 누를 때만 실제 AI 호출. 저장된 초안과 다른 점을 표시한다.
import { useState } from "react";

type Rule = { zone: string; start: string; end: string; quote: string };
type Res = { rules: Rule[]; unclear: string[]; model: string; at: string; check: boolean[]; error?: string };

export default function ReExtract({ gu, saved }: { gu: string; saved: Rule[] }) {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  const key = (r: Rule) => `${r.zone}|${r.start}|${r.end}`;
  const savedKeys = new Set(saved.map(key));

  async function run() {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/extract", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ gu }) });
      const j = await r.json();
      if (!r.ok) setErr(j.error ?? "실패"); else setRes(j);
    } catch {
      setErr("호출 실패 — 저장된 초안을 그대로 사용합니다");
    } finally { setBusy(false); }
  }

  const same = res && res.rules.length === saved.length && res.rules.every((r) => savedKeys.has(key(r)));
  return (
    <div>
      <button className="btn ghost" onClick={run} disabled={busy}>{busy ? "AI가 조문을 읽는 중…" : "🔄 지금 다시 추출 (실제 AI 호출)"}</button>
      {err && <p className="muted">{err}</p>}
      {res && (
        <div className="card">
          <p className="muted">방금 실제 호출 결과 · {res.model} · {res.at}</p>
          <table>
            <tbody>
              {res.rules.map((r, i) => (
                <tr key={i}>
                  <td>{r.zone}</td><td>{r.start} ~ {r.end}</td>
                  <td>{res.check[i] ? "✓ 원문에 있음" : "⚠ 원문에서 못 찾음"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>{same ? "저장된 초안과 같은 규칙입니다." : "저장된 초안과 다릅니다 — 담당자 확인이 필요합니다."}</p>
        </div>
      )}
    </div>
  );
}
