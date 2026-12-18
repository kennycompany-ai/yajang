import Link from "next/link";
import ShopMap from "@/components/ShopMap";
import Sources from "@/components/Sources";
import { sadangNow } from "@/lib/citydata";
import { prisma } from "@/lib/prisma";
import { byId, data, mapPoints, shops, STATUS, unknownReason } from "@/lib/shops";
import { fmtTime, recentSince } from "@/lib/time";
import { convertedShops, kindLabel, PUBLISH_MIN } from "@/lib/report";

export const dynamic = "force-dynamic";

export default async function GuPage({ searchParams }: { searchParams: Promise<{ sim?: string }> }) {
  const { sim } = await searchParams;
  const simOn = sim === "1";
  const [now, checkins, yesRows] = await Promise.all([
    sadangNow(),
    prisma.checkin.findMany({ where: { createdAt: { gte: recentSince() } }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.checkin.findMany({
      where: { kind: { in: ["yes_filed", "yes_unfiled"] } },
      orderBy: { createdAt: "asc" }, select: { shopId: true, kind: true },
    }),
  ]);
  // 신고 전환 현황 — 남현동 묶음. 가게별 마지막 「야장 해요」 상태 + 「아직」→「했어요」로 바뀐 가게
  const conv = convertedShops(yesRows.filter((r) => byId.has(r.shopId)));
  const lastYes = new Map<string, string>();
  for (const r of yesRows) if (byId.has(r.shopId)) lastYes.set(r.shopId, r.kind);
  const nFiled = [...lastYes.values()].filter((k) => k === "yes_filed").length;
  const nUnfiled = lastYes.size - nFiled;
  const pub = (n: number) => (n >= PUBLISH_MIN ? `${n}곳` : `공개 기준 미달(${PUBLISH_MIN}곳 미만)`);
  const c = data.counts;
  const affected = shops.filter((s) => s.st === "limit23");
  const unclear = shops.filter((s) => s.st === "unknown" || s.st === "limit23est");
  const checkedIds = [...new Set(checkins.filter((x) => x.kind === "start" || x.kind === "end").map((x) => x.shopId))];
  const sp = data.spop.hourly;

  return (
    <main className="wrap">
      <h1>달빛야장 상권 점검 — 예시: 사당오락 (관악구 남현동)</h1>
      <p className="lead">서울시·자치구가 달빛야장 상권을 열기 전에, 가게마다 조례상 바깥 영업 금지 시간과 먼저 안내할 곳을 미리 봅니다. 같은 방식으로 다른 상권도 볼 수 있습니다.</p>

      <div className="grid2">
        <div className="card"><div className="muted">영업 중 일반음식점</div><div className="stat">{data.total}</div></div>
        <div className="card"><div className="muted">23시부터 금지 자리</div><div className="stat">{c.limit23}</div><div className="muted">일반주거지역</div></div>
        <div className="card"><div className="muted">조례상 시간 제한 없음</div><div className="stat">{c.free}</div><div className="muted">상업·준주거</div></div>
        {(c.unknown ?? 0) + (c.limit23est ?? 0) > 0 && <div className="card"><div className="muted">확인 필요</div><div className="stat">{(c.unknown ?? 0) + (c.limit23est ?? 0)}</div><div className="muted">용도지역 못 받음</div></div>}
      </div>

      <div className="card">
        <div className="row">
          <b>지금 사당역 인파</b>
          <span className="muted">서울시 실시간 도시데이터 · {now.live ? "방금 조회" : now.note}</span>
        </div>
        <p>
          {now.min.toLocaleString()}~{now.max.toLocaleString()}명 · {now.lvl}
        </p>
        <p className="muted">관측 기준 {now.time} · 사당역 일대 지표이며 남현동 가게별 손님 수가 아닙니다.</p>
      </div>

      <h2>판정 지도 {simOn && "— 23→24시 완화 가정"}</h2>
      <div className="legend">
        {(["limit23", "free", "limit23est", "unknown"] as const).map((k) => (
          <span key={k}>{STATUS[k].short}</span>
        ))}
        <span>(검은 테두리 = 최근 24시간 체크인)</span>
      </div>
      <ShopMap
        points={mapPoints()}
        center={[37.4766, 126.9806]}
        zoom={16}
        focus={simOn ? affected.map((s) => s.id) : []}
        dim={simOn}
        checked={checkedIds}
      />

      <h2>규제 완화 시뮬레이터 <span className="muted">— 상생특구 옥외영업 시간 연장 검토 예시</span></h2>
      <div className="card">
        <p className="muted">가정 시나리오입니다. 실제 조례가 아니며, 매출·민원 변화를 예측하지 않습니다.</p>
        <p><b>일반주거지역 옥외영업 금지 시작을 23:00 → 24:00으로 늦춘다면?</b></p>
        <div className="row">
          {simOn ? (
            <Link className="btn ghost" href="/gu">가정 끄기</Link>
          ) : (
            <Link className="btn go" href="/gu?sim=1">가정 켜기</Link>
          )}
        </div>
        {simOn && (
          <table>
            <tbody>
              <tr><th>금지 시작이 1시간 늦어지는 가게</th><td><b>{affected.length}곳</b> (용도지역 확인된 일반주거 자리) · 추정 1곳 별도</td></tr>
              <tr><th>바뀌지 않는 가게</th><td>{c.free}곳 (이미 조례상 시간 제한 없음)</td></tr>
              <tr>
                <th>참고: 그 시각 남현동 생활인구</th>
                <td>
                  23시 {sp["23"].toLocaleString()}명 · 0시 {sp["00"].toLocaleString()}명
                  <div className="muted">서울 열린데이터광장 행정동별 생활인구(내국인), {data.spop.date}(금) 기준. 행정동 전체 추계로, 가게 주변 주민 수나 민원 예측이 아닙니다.</div>
                </td>
              </tr>
            </tbody>
          </table>
        )}
      </div>

      <h2>신고 전환 현황 <span className="muted">— 남현동 묶음</span></h2>
      <div className="card" id="conversion">
        <p className="muted">사장님이 「야장 해요」를 체크하며 남긴 신고 상태입니다. 가게 5곳 미만인 묶음은 숫자를 공개하지 않습니다. (시연 데이터 포함)</p>
        <table>
          <tbody>
            <tr><th>「아직 신고 안 했어요」 → 「신고 했어요」로 바뀐 가게</th><td data-k="converted"><b>{pub(conv.size)}</b></td></tr>
            <tr><th>지금 「바깥 신고 했어요」</th><td data-k="filed">{pub(nFiled)}</td></tr>
            <tr><th>지금 「아직 신고 안 했어요」</th><td data-k="unfiled">{pub(nUnfiled)}</td></tr>
          </tbody>
        </table>
      </div>

      <div className="card" id="doc-check">
        <h3>들어온 서류 원본 대조 — 문서확인번호 <span className="pill">계획 · 다음 단계</span></h3>
        <p>
          사장님이 정부24에 첨부하거나 구청 창구에 가져온 점검표·참고 도면·신청서 초안 PDF에 문서확인번호(YJ-XXXX-XXXX-XXXX)와 QR을 찍고,
          담당자가 번호를 치거나 QR을 찍으면 우리가 발급한 원본과 발급일을 열어 종이와 대조하는 방식입니다.
        </p>
        <p className="muted">아직 개발 전입니다. 구청 초기에는 무료로 제공할 계획입니다.</p>
      </div>

      <h2>최근 24시간 체크인</h2>
      <div className="card">
        <p className="muted">사장님이 스스로 알린 운영 상태와 「야장 해요」 체크입니다. 신고·허가를 증명하지 않습니다. (시연 데이터 포함)</p>
        {checkins.length === 0 ? (
          <p>아직 체크인이 없습니다. <Link href="/">사장님 화면</Link>에서 가게를 골라 「야장 시작」을 눌러 보세요.</p>
        ) : (
          <table>
            <thead><tr><th>시각</th><th>가게</th><th>기록</th><th>조례상 금지 시간</th></tr></thead>
            <tbody>
              {checkins.map((x) => {
                const s = byId.get(x.shopId);
                if (!s) return null;
                return (
                  <tr key={x.id}>
                    <td>{fmtTime(x.createdAt)}</td>
                    <td><Link href={`/shop/${encodeURIComponent(s.id)}`}>{s.name}</Link></td>
                    <td>{kindLabel(x.kind)}</td>
                    <td><span className="pill">{STATUS[s.st].short}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {unclear.length === 0 ? <p className="muted">남현동 {data.total}곳 모두 용도지역 확인됨</p> : <>
      <h2>확인 필요 {unclear.length}곳 — 숨기지 않고 사유를 보여 줍니다</h2>
      <div className="card">
        <table>
          <thead><tr><th>가게</th><th>지번</th><th>사유</th></tr></thead>
          <tbody>
            {unclear.map((s) => (
              <tr key={s.id}>
                <td><Link href={`/shop/${encodeURIComponent(s.id)}`}>{s.name}</Link>{s.st === "limit23est" && <div className="muted">23시 금지로 추정</div>}</td>
                <td>{s.jibun.replace("서울특별시 관악구 ", "")}</td>
                <td className="muted">{s.st === "limit23est" ? `용도지역 못 받음 · 주변 구분 「${s.surr}」으로 추정` : unknownReason(s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </>}

      <Sources />
    </main>
  );
}
