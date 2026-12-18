"use client";
// 「? 조례」 버튼 (T-187) — 결론 문장 옆. 누르면 작은 창(휴대폰은 아래에서 올라옴)에 조례 이름·시간 조항 원문·시행일·법제처 링크.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import raw from "@/data/ordin-text.json";

type O = { name: string; no: string; date: string; art: string; url: string; label: string; type?: string };
const GU = (raw as unknown as { gu: Record<string, O> }).gu;

export default function OrdinButton({ gu }: { gu: string }) {
  const [open, setOpen] = useState(false);
  const o = GU[gu];
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  return (
    <>
      <button type="button" className="ordin-btn" onClick={() => setOpen(true)} data-testid="ordin-btn" aria-haspopup="dialog">? 조례</button>
      {open && createPortal(
        <div className="ordin-back" onClick={() => setOpen(false)}>
          <div className="ordin-sheet" role="dialog" aria-modal="true" aria-label="조례 원문" data-testid="ordin-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="ordin-top"><b>조례 원문</b><button type="button" onClick={() => setOpen(false)} aria-label="닫기">× 닫기</button></div>
            {o ? (
              <>
                <p className="ordin-name">{o.name}</p>
                {(o.no || o.date) && <p className="ordin-meta">{[o.no, o.date].filter(Boolean).join(" · ")}</p>}
                {o.art ? <blockquote className="ordin-art">{o.art}</blockquote> : <p className="ordin-art">{o.label}</p>}
                <p><a href={o.url} target="_blank" rel="noreferrer">법제처 국가법령정보센터에서 원문 보기 →</a></p>
              </>
            ) : (
              <p className="ordin-name">{gu || "이 구"}는 옥외영업 조례가 없어요.</p>
            )}
          </div>
        </div>, document.body)}
    </>
  );
}
