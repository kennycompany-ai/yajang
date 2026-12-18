// 사전 점검표 (5.4판 §4-2) — 서울 공통 양식 + 구별 조례 특이사항 + 공공데이터 자동 판정.
// 시연 3곳은 T-155 §4 값 그대로(src/data/checklist.json), 그 밖의 가게는 조례 시간 + 바깥 조리 + 나머지 「확인」.
// hook 없음 — 서버 화면(/shop/[id])과 지도 확인서(클라이언트) 양쪽에서 쓴다.
import raw from "@/data/checklist.json";
import Src from "./Src";

export type Mark = "x" | "ok" | "warn" | "ask";
export type Row = { code: string; item: string; mark: Mark; text: string; src: string[]; f: string };

const data = raw as unknown as {
  disclaimer: string;
  legend: Record<Mark, string>;
  shops: Record<string, { name: string; rows: Row[] }>;
  generic: Row[];
};

export const CHECK_DISCLAIMER = data.disclaimer;
export const CHECK_LEGEND = data.legend;
const ICON: Record<Mark, string> = { x: "❌", ok: "✔", warn: "⚠", ask: "⬜" };
const ORDER: Record<Mark, number> = { x: 0, warn: 1, ask: 2, ok: 3 };

/** 이 가게의 점검표 줄 — 시연 3곳은 실제 값, 그 밖은 조례 시간(호출 측 판정) + 공통 칸 */
export function checkRows(id: string, time: { mark: Mark; text: string }): { rows: Row[]; real: boolean } {
  const s = data.shops[id];
  if (s) return { rows: s.rows, real: true };
  const t: Row = { code: "조례", item: "바깥 영업 시간", mark: time.mark, text: time.text, src: ["ordinance"], f: "F-709" };
  return { rows: [t, ...data.generic].sort((a, b) => ORDER[a.mark] - ORDER[b.mark]), real: false };
}

/** 신호등 배지 줄 — ❌ n ⚠ n ✔ n ⬜ n */
export function Badges({ rows }: { rows: Row[] }) {
  const n = (m: Mark) => rows.filter((r) => r.mark === m).length;
  return (
    <p className="ck-badges" data-testid="ck-badges">
      {(["x", "warn", "ok", "ask"] as Mark[]).map((m) => (
        <span key={m} className={`ck-b ${m}`} title={data.legend[m]}>{ICON[m]} {n(m)}</span>
      ))}
    </p>
  );
}

export default function Checklist({ id, time, mode = "full", href }: {
  id: string; time: { mark: Mark; text: string }; mode?: "full" | "badges"; href?: string;
}) {
  const { rows, real } = checkRows(id, time);

  if (mode === "badges") {
    return (
      <div className="ck ck-sum" data-testid="checklist-summary">
        <div className="ck-bline"><span className="ck-lbl">사전 점검표</span><Badges rows={rows} />{href && <a className="ck-all" href={href}>걸린 항목 보기 →</a>}</div>
      </div>
    );
  }

  const hit = rows.filter((r) => r.mark === "x" || r.mark === "warn");
  const rest = rows.filter((r) => r.mark === "ok" || r.mark === "ask");
  const line = (r: Row) => (
    <li key={r.code + r.item} className={`ck-${r.mark}`}>
      <span className="ck-i" aria-label={data.legend[r.mark]}>{ICON[r.mark]}</span>
      <span className="ck-t"><b>{r.item}</b> {r.text}
        {(r.mark === "x" || r.mark === "warn") && <> <Src k={r.src} calc={`근거 ${r.f}`} /></>}</span>
    </li>
  );
  return (
    <div className="ck" id="checklist" data-testid="checklist">
      <Badges rows={rows} />
      <ul className="ck-list">{hit.map(line)}</ul>
      <details className="bm-more ck-rest">
        <summary>걸리는 점 없음 ✔ · 확인할 것 ⬜ {rest.length}개 자세히</summary>
        <ul className="ck-list">{rest.map(line)}</ul>
        <p className="muted ck-legend">❌ 불가 사유 발견 · ✔ 이 항목에서 걸리는 점 없음(허가 보장 아님) · ⚠ 실측·확인 필요 · ⬜ 사장님·구청 확인
          {!real && " · 이 가게는 공공데이터 자동 판정 준비 중 — 조례 시간·바깥 조리만 판정했습니다"}</p>
      </details>
      {!real && <p className="muted ck-legend">자동 판정 준비 중 — 조례 시간·바깥 조리만 판정</p>}
    </div>
  );
}
