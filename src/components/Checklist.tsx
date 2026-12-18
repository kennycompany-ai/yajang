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
const ICON: Record<Mark, string> = { x: "❌", ok: "✔", warn: "⚠", ask: "⬜" };
const ORDER: Record<Mark, number> = { x: 0, warn: 1, ask: 2, ok: 3 };

/** 이 가게의 점검표 줄 — 시연 3곳은 실제 값, 그 밖은 조례 시간(호출 측 판정) + 공통 칸 */
export function checkRows(id: string, time: { mark: Mark; text: string }): { rows: Row[]; real: boolean } {
  const s = data.shops[id];
  if (s) return { rows: s.rows, real: true };
  const t: Row = { code: "조례", item: "바깥 영업 시간", mark: time.mark, text: time.text, src: ["ordinance"], f: "F-709" };
  return { rows: [t, ...data.generic].sort((a, b) => ORDER[a.mark] - ORDER[b.mark]), real: false };
}

export default function Checklist({ id, time, mode = "full", href }: {
  id: string; time: { mark: Mark; text: string }; mode?: "full" | "summary"; href?: string;
}) {
  const { rows, real } = checkRows(id, time);
  const nx = rows.filter((r) => r.mark === "x").length;
  const nw = rows.filter((r) => r.mark === "warn").length;

  if (mode === "summary") {
    const top = rows.filter((r) => r.mark === "x" || r.mark === "warn").slice(0, 3);
    return (
      <div className="ck ck-sum" data-testid="checklist-summary">
        <p className="ck-count"><b>사전 점검표</b> <span className="ck-n x">❌ {nx}</span> <span className="ck-n warn">⚠ {nw}</span></p>
        <ul className="ck-top">
          {top.map((r) => (
            <li key={r.code + r.item} className={`ck-${r.mark}`}>
              <span className="ck-i" aria-label={data.legend[r.mark]}>{ICON[r.mark]}</span> <b>{r.item}</b> {r.text}
            </li>
          ))}
        </ul>
        {href && <a className="bm-btn" href={href}>점검표 전체</a>}
        <p className="ck-disc">{data.disclaimer}</p>
      </div>
    );
  }

  return (
    <div className="ck" id="checklist" data-testid="checklist">
      <p className="ck-count"><span className="ck-n x">❌ 불가 사유 {nx}</span> <span className="ck-n warn">⚠ 주의 {nw}</span></p>
      <table className="ck-tbl">
        <tbody>
          {rows.map((r) => (
            <tr key={r.code + r.item} className={`ck-${r.mark}`}>
              <td className="ck-i" aria-label={data.legend[r.mark]}>{ICON[r.mark]}</td>
              <th scope="row">{r.item}</th>
              <td>{r.text}
                {(r.mark === "x" || r.mark === "warn") && <> <Src k={r.src} calc={`근거 ${r.f}`} /></>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted ck-legend">❌ 불가 사유 발견 · ✔ 이 항목에서 걸리는 점 없음(허가 보장 아님) · ⚠ 실측·확인 필요 · ⬜ 사장님·구청 확인
        {!real && " · 이 가게는 공공데이터 자동 판정 준비 중 — 조례 시간·바깥 조리만 판정했습니다"}</p>
      <p className="ck-disc">{data.disclaimer}</p>
    </div>
  );
}
