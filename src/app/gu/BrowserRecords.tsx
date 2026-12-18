"use client";
// 구청 화면의 「이 브라우저에서 만든 기록」 — 사장님 역할로 만든 서류 번호·신고 상태를 바로 본다 (T-169 · §10).
// 서버 저장이 없으니 다른 브라우저·다른 사람 기록은 보이지 않는다.
import Link from "next/link";
import { conversionOf, kindOf } from "@/lib/owner-store";
import { useDocs, useShop, useShops } from "@/lib/use-owner-store";
import s from "./gu.module.css";

export function MyDocs() {
  const docs = useDocs();
  return (
    <div className={`card ${s.myDocs}`} data-testid="my-docs">
      <h3 className={s.h3}>이 브라우저에서 만든 서류</h3>
      {docs.length === 0 ? (
        <p className="muted" data-empty="1">아직 없어요. 사장님 화면에서 신청서 초안을 받으면 여기에 번호가 생겨요.</p>
      ) : (
        <ul className={s.docList}>
          {docs.map((d) => (
            <li key={d.code}>
              <Link href={`/check/${encodeURIComponent(d.code)}`} className={s.docCode} data-code={d.code}>{d.code}</Link>
              <span className="muted">{d.name ?? "가게"}{d.area != null ? ` · 바깥 ${d.area}㎡` : ""} · {d.issued}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const LABEL = { yes_filed: "야장 해요 · 신고 했어요", yes_unfiled: "야장 해요 · 아직 신고 안 했어요", no: "야장 안 해요" } as const;

/** 신고 전환 현황 — 시연용 예시(서버 파일) + 이 브라우저 기록을 합쳐 보이되 둘을 나눠 적는다 */
export function Conversion({ sample }: { sample: { filed: number; intent: number } }) {
  const c = conversionOf(useShops());
  const filed = sample.filed + c.filed;
  const yes = sample.filed + sample.intent + c.yes;
  const row = (k: string, label: string, ex: number, mine: number) => (
    <li data-k={k}>
      <span>{label}</span>
      <span><b data-n={k}>{ex + mine}곳</b> <span className="muted">(시연용 예시 <span data-ex={k}>{ex}</span>곳 · 내 기록 <span data-mine={k}>{mine}</span>곳)</span></span>
    </li>
  );
  return (
    <div className="card" id="conversion">
      <p className={s.big}>「야장 해요」 가게 {yes}곳 중 <b data-k="filed-total">{filed}곳</b>이 바깥 신고를 마쳤어요</p>
      <ul className={s.counts}>
        {row("filed", "지금 「바깥 신고 했어요」", sample.filed, c.filed)}
        {row("unfiled", "지금 「아직 신고 안 했어요」", sample.intent, c.unfiled)}
        <li data-k="converted-row"><span>「아직」 → 「신고 했어요」로 바뀐 가게</span><span><b data-k="converted">{c.converted}곳</b> <span className="muted">(내 기록만)</span></span></li>
      </ul>
      <p className="muted" data-testid="conv-demo">시연용 예시는 실제 신고 기록이 아닌 임의 값이고, 내 기록은 이 브라우저에서 만든 기록입니다. 운영 단계에서는 사장님 확인 뒤 모아 보고, 가게 5곳 미만 묶음은 숫자를 공개하지 않습니다.</p>
    </div>
  );
}

export function SelAnswer({ shopId }: { shopId: string }) {
  const k = kindOf(useShop(shopId).rec);
  return <span data-k="sel-answer">{k ? LABEL[k] : "아직 없음"}</span>;
}
