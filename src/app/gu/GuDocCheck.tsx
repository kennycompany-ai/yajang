"use client";
// /gu 패널 안 서류 확인 (T-216) — 번호를 넣거나 「최근 들어온 서류」 번호를 누르면 페이지 이동 없이 패널 맨 위에 결과를 펼친다.
// /check/{번호} 는 주소를 직접 입력할 때만 연다 (Kenny 지시).
import { useEffect, useRef, useState } from "react";
import type { DocResult } from "@/lib/docresult";
import c from "@/app/check/check.module.css";
import s from "./gu.module.css";

export const GU_DOC_EVENT = "gu-doc";
export function openDoc(code: string) {
  window.dispatchEvent(new CustomEvent(GU_DOC_EVENT, { detail: code }));
}

const ICON = { x: "❌", warn: "⚠", ask: "⬜", ok: "✔" } as const;
const pyeong = (m2: number) => Math.round(m2 / 3.3058);

export default function GuDocCheck() {
  const [val, setVal] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<DocResult | null>(null);
  const top = useRef<HTMLDivElement>(null);

  async function run(code: string) {
    const v = code.trim();
    if (!v) return;
    setVal(v); setBusy(true);
    try {
      const r = await fetch(`/api/doc?code=${encodeURIComponent(v)}`, { cache: "no-store" });
      setRes((await r.json()) as DocResult);
    } catch {
      setRes({ ok: false, reason: "지금 확인하지 못했어요. 다시 눌러 주세요." });
    } finally {
      setBusy(false);
      top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }
  useEffect(() => {
    const on = (e: Event) => run(String((e as CustomEvent).detail ?? ""));
    window.addEventListener(GU_DOC_EVENT, on);
    return () => window.removeEventListener(GU_DOC_EVENT, on);
  }, []);

  return (
    <div ref={top} className={s.docCheck}>
      <form className={c.form} role="search" aria-label="문서확인번호로 서류 확인" onSubmit={(e) => { e.preventDefault(); run(val); }}>
        <label htmlFor="doc-code" className={c.label}>문서확인번호</label>
        <div className={c.row}>
          <input id="doc-code" name="code" value={val} onChange={(e) => setVal(e.target.value)} placeholder="YJ-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} className={c.input} />
          <button type="submit" className={c.go} disabled={busy}>{busy ? "확인 중…" : "서류 확인"}</button>
        </div>
      </form>
      {res && !res.ok && <div className={c.err} role="alert" data-testid="gu-doc-error"><b>{res.reason}</b></div>}
      {res && res.ok && (
        <section className={s.docCard} aria-label="서류 확인 결과" data-testid="gu-doc-result">
          <div className={s.docCardHead}>
            <div>
              <span className={s.docKind}>야장(옥외영업) 신청 서류 · <span className={s.nowrap}>{res.code}</span></span>
              <b className={s.docName}>{res.name}</b>
            </div>
            <button type="button" className={s.docClose} onClick={() => setRes(null)} aria-label="결과 닫기">× 닫기</button>
          </div>
          <p className={c.badges}>
            <span data-m="x">❌ 불가 {res.nx}</span><span data-m="warn">⚠ 주의 {res.nw}</span><span data-m="ask">⬜ 확인 {res.ask.length}</span><span data-m="ok">✔ 걸림 없음 {res.okN}</span>
            {!res.real && <span data-m="scope">조례 시간·공통 항목 기준</span>}
          </p>

          <h3 className={s.docH}>신청 내용</h3>
          <table className={s.docTbl} data-testid="gu-doc-app"><tbody>
            <tr><th>가게</th><td>{res.name}</td></tr>
            <tr><th>주소</th><td>{res.addr}</td></tr>
            <tr><th>바깥 영업 면적</th><td><b>{res.area > 0 ? `${res.area}㎡ (약 ${pyeong(res.area)}평)` : "면적 적지 않음"}</b></td></tr>
            <tr><th>서류 발급일</th><td>{res.issued}</td></tr>
            <tr><th>인허가 관리번호</th><td>{res.shopId}</td></tr>
          </tbody></table>

          <h3 className={s.docH}>가게 앞 배치 도면 <span className={s.docSub}>공공 도로·필지 자료로 그린 참고 도면 · 실측 후 확인</span></h3>
          <iframe className={s.docPlan} title={`${res.name} 가게 앞 배치 도면`} loading="lazy" data-testid="gu-doc-plan"
            src={`/shop/${encodeURIComponent(res.shopId)}/plan?embed=1${res.area > 0 ? `&rf_D=${Math.min(10, Math.max(0.5, Math.round((res.area / 6) * 10) / 10))}` : ""}`} />

          <h3 className={s.docH}>점검 결과 — 먼저 볼 것 {res.first.length} · 담당자 확인 {res.ask.length}</h3>
          <table className={s.docTbl} data-testid="gu-doc-rows"><tbody>
            {[...res.first, ...res.ask].map((r, i) => (
              <tr key={i} data-mark={r.mark}>
                <th><span className={s.docMk}>{ICON[r.mark]}</span>{r.item}</th>
                <td>{r.text}
                  {r.basis.length > 0 && (
                    <details className={c.why}><summary>근거</summary>
                      <ul className={c.basis}>{r.basis.map((b, j) => <li key={j}><b>{b.name}</b> · {b.org} · 기준 {b.at}{b.url && <> · <a href={b.url} target="_blank" rel="noreferrer">원문</a></>}</li>)}</ul>
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </tbody></table>
        </section>
      )}
    </div>
  );
}
