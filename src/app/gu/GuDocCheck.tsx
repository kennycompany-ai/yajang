"use client";
// /gu 패널 안 서류 확인 (T-216) — 번호를 넣거나 「최근 들어온 서류」 번호를 누르면 페이지 이동 없이 패널 맨 위에 결과를 펼친다.
// /check/{번호} 는 주소를 직접 입력할 때만 연다 (Kenny 지시).
import { useEffect, useRef, useState } from "react";
import type { DocResult, DocRow } from "@/lib/docresult";
import c from "@/app/check/check.module.css";
import s from "./gu.module.css";

export const GU_DOC_EVENT = "gu-doc";
export function openDoc(code: string) {
  window.dispatchEvent(new CustomEvent(GU_DOC_EVENT, { detail: code }));
}

const ICON = { x: "❌", warn: "⚠", ask: "⬜", ok: "✔" } as const;
const pyeong = (m2: number) => Math.round(m2 / 3.3058);

function Item({ r }: { r: DocRow }) {
  return (
    <li className={c.item} data-mark={r.mark}>
      <div className={c.itemHead}><span className={c.mk}>{ICON[r.mark]}</span><b>{r.item}</b><span className={c.code}>{r.code}</span></div>
      <p className={c.val}>{r.text}</p>
      {r.basis.length > 0 && (
        <details className={c.why}><summary>근거</summary>
          <ul className={c.basis}>{r.basis.map((b, i) => <li key={i}><b>{b.name}</b> · {b.org} · 기준 {b.at}{b.url && <> · <a href={b.url} target="_blank" rel="noreferrer">원문</a></>}</li>)}</ul>
        </details>
      )}
    </li>
  );
}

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
              <b className={s.docName}>{res.name}</b> <span className="muted">· {res.code}</span>
              <p className={s.small}>{res.addr} · 바깥 <b>{res.area > 0 ? `${res.area}㎡(약 ${pyeong(res.area)}평)` : "면적 적지 않음"}</b> · 발급 {res.issued}</p>
            </div>
            <button type="button" className={s.docClose} onClick={() => setRes(null)} aria-label="결과 닫기">× 닫기</button>
          </div>
          <p className={c.badges}>
            <span data-m="x">❌ 불가 {res.nx}</span><span data-m="warn">⚠ 주의 {res.nw}</span><span data-m="ask">⬜ 확인 {res.ask.length}</span><span data-m="ok">✔ 걸림 없음 {res.okN}</span>
            {!res.real && <span data-m="scope">조례 시간·공통 항목 기준</span>}
          </p>
          <div className={s.docCols}>
            <div>
              <h3 className={s.docH}>먼저 볼 것 {res.first.length}</h3>
              {res.first.length ? <ul className={c.list}>{res.first.map((r, i) => <Item key={i} r={r} />)}</ul> : <p className={s.small}>걸리는 칸이 없습니다.</p>}
            </div>
            <div>
              <h3 className={s.docH}>담당자 확인 {res.ask.length}</h3>
              <ul className={c.list}>{res.ask.map((r, i) => <Item key={i} r={r} />)}</ul>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
