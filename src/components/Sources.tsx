import { data } from "@/lib/shops";

export default function Sources() {
  return (
    <section className="foot">
      <h3>데이터 출처 · 수집 시각</h3>
      <ul>
        {data.sources.map((s) => (
          <li key={s.name}>
            <a href={s.url} target="_blank" rel="noreferrer">{s.name}</a> — {s.org} · {s.at} · {s.n}
          </li>
        ))}
      </ul>
      <p>
        판정은 「신고하고 옥외영업을 한다면 이 자리에 적용되는 조례상 금지 시간」입니다. 옥외영업을 할 수 있는지(신고·바깥 공간 사용 권한 등)는
        관할 구청 확인이 필요합니다. 판정 데이터 생성 {data.built_at}.
      </p>
    </section>
  );
}
