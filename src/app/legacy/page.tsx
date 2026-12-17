import Link from "next/link";
import ShopMap from "@/components/ShopMap";
import Sources from "@/components/Sources";
import { byId, data, EXAMPLE_IDS, mapPoints, search, STATUS, verdict } from "@/lib/shops";

export default async function LegacyHome({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const results = search(q);
  const ex = EXAMPLE_IDS.map((id) => byId.get(id)!);

  return (
    <main className="wrap">
      <h1>같은 골목인데, 한 집은 밤 11시부터 야장 금지.<br />21m 옆집은 시간 제한이 없습니다.</h1>
      <p className="lead">
        가게 이름을 찾으면 그 자리에 적용되는 <b>조례상 옥외영업 금지 시간</b>을 조례 조문과 함께 알려 드립니다.
        지금은 {data.area.name} 영업 중 음식점 {data.total}곳.
      </p>

      <div className="vs">
        {ex.map((s) => {
          const v = verdict(s);
          const st = STATUS[s.st];
          return (
            <Link key={s.id} href={`/shop/${encodeURIComponent(s.id)}`}>
              <div className="card">
                <span className="pill">{st.short}</span>
                <div className="big">{s.name}</div>
                <p>{v.head}</p>
                <p className="muted">{s.zones.join(" · ")} · {s.addr.replace("서울특별시 관악구 ", "")}</p>
                <p className="muted">눌러서 근거 조문 보기 →</p>
              </div>
            </Link>
          );
        })}
      </div>

      <h2>우리 가게 찾기</h2>
      <form action="/" method="get" className="row">
        <input type="search" name="q" defaultValue={q} placeholder="가게 이름이나 주소 (예: 치킨, 남현1길)" />
        <button className="btn primary" type="submit">찾기</button>
      </form>
      {q && (
        <div className="card list">
          {results.length === 0 && <p className="muted">「{q}」에 맞는 가게가 없습니다. 지금은 남현동 영업 중 일반음식점만 들어 있습니다.</p>}
          {results.map((s) => (
            <Link key={s.id} href={`/shop/${encodeURIComponent(s.id)}`}>
              <span className="pill">{STATUS[s.st].short}</span>
              <b>{s.name}</b> <span className="muted">{s.addr.replace("서울특별시 관악구 ", "")}</span>
            </Link>
          ))}
        </div>
      )}

      <h2>남현동 {data.total}곳 한눈에</h2>
      <div className="legend">
        {(["limit23", "free", "limit23est", "unknown"] as const).map((k) => (
          <span key={k}>{STATUS[k].short} {data.counts[k] ?? 0}</span>
        ))}
      </div>
      <ShopMap points={mapPoints()} center={[37.4759, 126.9785]} zoom={17} focus={EXAMPLE_IDS} />
      <p className="muted">점을 누르면 그 가게 판정으로 갑니다. 굵은 점 2개가 위의 두 가게입니다.</p>

      <Sources />
    </main>
  );
}
