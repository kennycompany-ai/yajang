"use client";
// 구청 화면의 「이 브라우저에서 만든 기록」 — 사장님 역할로 만든 서류 번호·신고 상태를 바로 본다 (T-169 · §10).
// 서버 저장이 없으니 다른 브라우저·다른 사람 기록은 보이지 않는다.
import { conversionOf, kindOf } from "@/lib/owner-store";
import { useDocs, useShop, useShops } from "@/lib/use-owner-store";
import { openDoc } from "./GuDocCheck";
import s from "./gu.module.css";

export type SampleDoc = { code: string; name: string; area: number; filedAt: string | null };

export function MyDocs({ samples = [] }: { samples?: SampleDoc[] }) {
  const docs = useDocs();
  return (
    <div className={`card ${s.myDocs}`} data-testid="my-docs">
      {docs.length > 0 && (
        <ul className={s.docList}>
          {docs.map((d) => (
            <li key={d.code}>
              <button type="button" className={s.docCode} data-code={d.code} onClick={() => openDoc(d.code)}>{d.code}</button>
              <span className="muted">{d.name ?? "가게"}{d.area != null ? ` · 바깥 ${d.area}㎡` : ""} · {d.issued}</span>
            </li>
          ))}
        </ul>
      )}
      <ul className={s.docList} data-testid="sample-docs">
        {samples.map((d) => (
          <li key={d.code}>
            <button type="button" className={s.docCode} data-code={d.code} onClick={() => openDoc(d.code)}>{d.code}</button>
            <span className="muted">{d.name} · 바깥 {d.area}㎡{d.filedAt ? ` · ${d.filedAt}` : ""} · 예시</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const LABEL = { yes_filed: "야장 해요 · 신고 했어요", yes_unfiled: "야장 해요 · 아직 신고 안 했어요", no: "야장 안 해요" } as const;

/** 신고 전환 현황 — 예시 가게(서버 파일) + 이 브라우저 기록의 합계만 보인다 (T-182) */
export function Conversion({ sample }: { sample: { filed: number; intent: number } }) {
  const c = conversionOf(useShops());
  const filed = sample.filed + c.filed;
  const unfiled = sample.intent + c.unfiled;
  return (
    <div className="card" id="conversion">
      <p className={s.big}>「야장 해요」 가게 {filed + unfiled}곳 중 <b data-k="filed-total">{filed}곳</b>이 바깥 신고를 마쳤어요</p>
      <ul className={s.counts}>
        <li data-k="filed"><span>신고 완료</span><b data-n="filed">{filed}곳</b></li>
        <li data-k="unfiled"><span>야장 해요 · 신고 전</span><b data-n="unfiled">{unfiled}곳</b></li>
        <li data-k="converted-row"><span>「아직」 → 「신고 했어요」로 바뀐 가게</span><b data-k="converted">{c.converted}곳</b></li>
      </ul>
    </div>
  );
}

export function SelAnswer({ shopId }: { shopId: string }) {
  const k = kindOf(useShop(shopId).rec);
  return <span data-k="sel-answer">{k ? LABEL[k] : "아직 없음"}</span>;
}
