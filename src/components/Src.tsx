"use client";
// 출처 「?」 — 판단·숫자 옆에 붙여 데이터명·기관·기준일·링크(계산 값이면 계산식·근거)를 펼쳐 보인다.
// 키 기반: k = SOURCES 의 id. calc 는 그 값을 만든 계산식·법 근거(있을 때).
// 누르면 열리고(마우스를 올려서는 안 열림) 다시 누르기·바깥 누르기·Esc 로 닫힌다 (T-194).
// 위치: 휴대폰(폭 600 미만)은 화면 아래 시트, 그 밖은 버튼 아래 — 오른쪽 끝을 넘으면 왼쪽으로 당겨 화면 안에 둔다.
// 문단(<p>) 안에도 넣을 수 있게 span·button 만 쓴다.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { SOURCES } from "@/lib/sources";

const GAP = 12;
// 내부 근거 번호(F-…)는 화면에 내지 않는다 (C-466 금지 규칙)
const noF = (t?: string) => (t ?? "").replace(/\s*\(?\[?(근거\s*)?F-[0-9][0-9·,\s]*\]?\)?/g, "").replace(/^\s*근거\s*$/, "").trim();

export default function Src({ k, calc }: { k: string | string[]; calc?: string }) {
  const keys = Array.isArray(k) ? k : [k];
  const list = keys.map((id) => SOURCES.find((x) => x.id === id)).filter((x) => x != null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<CSSProperties>({});
  const box = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const place = () => {
      const b = btn.current?.getBoundingClientRect();
      const vw = window.innerWidth;
      if (!b) return;
      if (vw < 600) {
        setPos({ position: "fixed", left: 0, right: 0, bottom: 0, top: "auto", width: "auto", maxHeight: "60vh", overflowY: "auto", zIndex: 1000, padding: "14px 16px calc(18px + env(safe-area-inset-bottom))", fontSize: 15, borderWidth: "2px 0 0", boxShadow: "0 -8px 24px rgba(28,29,31,.2)" });
      } else {
        const w = Math.min(320, vw * 0.8);
        const over = b.left + w - (vw - GAP);
        setPos({ left: over > 0 ? -over : 0, width: w });
      }
    };
    place();
    const onDown = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    window.addEventListener("resize", place);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("resize", place); document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <span className="src-q" data-src={keys.join(" ")} data-open={open ? "1" : undefined} ref={box}>
      <button type="button" aria-label="출처 보기" aria-expanded={open} ref={btn} onClick={() => setOpen((o) => !o)}>?</button>
      <span className="src-pop" role="dialog" aria-label="출처" style={{ ...pos, display: open ? "block" : "none" }}>
        {noF(calc) && <span className="src-l"><b>계산</b> {noF(calc)}</span>}
        {list.map((x) => (
          <span className="src-l" key={x.id}>
            <b>{x.name}</b> · {x.org} · {noF(x.at)}
            {x.url && <> · <a href={x.url} target="_blank" rel="noreferrer">원본</a></>}
          </span>
        ))}
        <span className="src-l"><a href="/sources">데이터 출처 전체 →</a></span>
        {pos.position === "fixed" && <button type="button" className="src-close" onClick={() => setOpen(false)} style={{ display: "block", width: "100%", minHeight: 48, marginTop: 10, fontSize: 17, fontWeight: 800 }}>닫기</button>}
      </span>
    </span>
  );
}
