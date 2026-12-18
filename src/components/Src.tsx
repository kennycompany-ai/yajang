// 출처 「?」 — 판단·숫자 옆에 붙여 데이터명·기관·기준일·링크(계산 값이면 계산식·근거)를 펼쳐 보인다.
// 키 기반: k = SOURCES 의 id. calc 는 그 값을 만든 계산식·법 근거(있을 때).
// JS 없이 :focus-within 으로 펼친다 — 문단(<p>) 안에도 넣을 수 있게 span·button 만 쓴다.
import { SOURCES } from "@/lib/sources";

export default function Src({ k, calc }: { k: string | string[]; calc?: string }) {
  const keys = Array.isArray(k) ? k : [k];
  const list = keys.map((id) => SOURCES.find((x) => x.id === id)).filter((x) => x != null);
  return (
    <span className="src-q" data-src={keys.join(" ")}>
      <button type="button" aria-label="출처 보기">?</button>
      <span className="src-pop" role="tooltip">
        {calc && <span className="src-l"><b>계산</b> {calc}</span>}
        {list.map((x) => (
          <span className="src-l" key={x.id}>
            <b>{x.name}</b> · {x.org} · {x.at}
            {x.url && <> · <a href={x.url} target="_blank" rel="noreferrer">원본</a></>}
          </span>
        ))}
        <span className="src-l"><a href="/sources">데이터 출처 전체 →</a></span>
      </span>
    </span>
  );
}
