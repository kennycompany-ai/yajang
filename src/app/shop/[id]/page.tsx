import Link from "next/link";
import { notFound } from "next/navigation";
import ShopMap from "@/components/ShopMap";
import RoadFront, { type RFParams } from "./RoadFront";
import { prisma } from "@/lib/prisma";
import { byId, data, mapPoints, shops, STATUS, verdict } from "@/lib/shops";
import { fmtTime, recentSince } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function ShopPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string } & RFParams> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { done } = sp;
  const s = byId.get(decodeURIComponent(id));
  if (!s) notFound();
  const v = verdict(s);
  const st = STATUS[s.st];
  const recent = await prisma.checkin.findMany({
    where: { shopId: s.id, createdAt: { gte: recentSince() } },
    orderBy: { createdAt: "desc" },
    take: 5,
  });
  const last = recent[0];
  const near = shops
    .filter((o) => o.id !== s.id)
    .map((o) => ({ o, d: Math.hypot((o.lat - s.lat) * 111000, (o.lon - s.lon) * 88000) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 40)
    .map((x) => x.o);

  return (
    <main className="wrap">
      <p><Link href="/" className="muted">← 가게 찾기</Link></p>
      <h1>{s.name}</h1>
      <p className="muted">{s.biz} · {s.addr}</p>

      <div className="card">
        <p className="muted">신고하고 옥외영업을 한다면, 이 자리의 조례상 금지 시간</p>
        <div className="big">{v.head}</div>
        <p>{v.basis}</p>
        <div className="warn">
          <b>야장을 할 수 있는지는 따로 확인해야 합니다.</b> 이 판정은 시간만 봅니다. 옥외영업 신고와 바깥 자리 사용 권한은 아래 항목을 확인하세요.
        </div>
      </div>

      <div className="grid2">
        <div className="card">
          <h3>야장 전에 확인할 것</h3>
          <ol>
            <li>구청에 <b>옥외영업 신고</b> (관악구 조례 제4조)</li>
            <li>가게 밖 자리를 영업장으로 쓰면 <b>영업장 면적 변경신고</b> — 바꾼 날부터 7일 이내 (식품위생법 시행규칙 제43조)</li>
            <li>그 바깥 자리를 쓸 <b>정당한 사용 권한</b> 증명 서류 (같은 조)</li>
            <li>도로·인도 위라면 별도 허가가 필요할 수 있어 구청 확인</li>
          </ol>
          <p className="muted">문의: {data.ordin.dept}</p>
        </div>
        <div className="card">
          <h3>이 자리 정보</h3>
          <table>
            <tbody>
              <tr><th>용도지역</th><td>{s.zones.length ? s.zones.join(" · ") : "건축물대장에서 못 받음"}</td></tr>
              <tr><th>지번</th><td>{s.jibun.replace("서울특별시 관악구 ", "")}</td></tr>
              <tr><th>시설 규모</th><td>{s.scl ? `${s.scl}㎡` : "-"}</td></tr>
              <tr><th>주변 구분</th><td>{s.surr || "(빈 값)"}</td></tr>
              <tr><th>인허가일</th><td>{s.lic_ymd ?? "-"}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <RoadFront id={s.id} lon={s.lon} lat={s.lat} sp={sp} />

      <h2>체크인 — 오늘 야장 운영을 구청에 알리기</h2>
      <div className="card">
        <p className="muted">
          사장님이 스스로 알리는 운영 상태입니다. 신고·허가를 증명하지 않고, 체크인을 안 했다고 위반이라는 뜻도 아닙니다.
          <b> 시연용 화면이라 누구나 누를 수 있습니다.</b>
        </p>
        {done && <p>✓ {done === "start" ? "야장 시작" : "정리 완료"}을 기록했습니다. 구청 화면에 바로 보입니다.</p>}
        <form action="/api/checkin" method="post" className="row">
          <input type="hidden" name="shopId" value={s.id} />
          <button className="btn go" name="kind" value="start" type="submit">🏮 야장 시작</button>
          <button className="btn ok" name="kind" value="end" type="submit">🧹 정리 완료</button>
        </form>
        <h3>구청 화면에는 이렇게 보입니다</h3>
        {last ? (
          <table>
            <tbody>
              {recent.map((c) => (
                <tr key={c.id}>
                  <td>{fmtTime(c.createdAt)}</td>
                  <td>{s.name}</td>
                  <td>{c.kind === "start" ? "야장 시작" : "정리 완료"}</td>
                  <td>{st.short}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">아직 이 가게의 체크인이 없습니다.</p>
        )}
        <p><Link href="/gu">구청 화면 전체 보기 →</Link></p>
      </div>

      <h2>근거 조문</h2>
      <div className="quote">{data.ordin.art5}</div>
      <div className="quote">{data.ordin.art4}</div>
      <div className="quote">식품위생법 시행규칙 {data.rule43}{"\n"}{data.rule43_head}</div>
      <p className="muted">
        <a href={data.ordin.url} target="_blank" rel="noreferrer">{data.ordin.name}</a> ({data.ordin.no}, {data.ordin.promulgated})
      </p>

      <h2>주변 가게</h2>
      <ShopMap points={mapPoints([s, ...near])} center={[s.lat, s.lon]} zoom={18} focus={[s.id]} height={320} />
    </main>
  );
}
