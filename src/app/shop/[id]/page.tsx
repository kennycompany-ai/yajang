import Link from "next/link";
import { notFound } from "next/navigation";
import ShopMap from "@/components/ShopMap";
import Checklist, { type Mark } from "@/components/Checklist";
import OwnerVerdict, { type TimeKind } from "@/components/OwnerVerdict";
import { ActionBar, ActionButton, CallButton, More, OwnerFoot, OwnerPage, TaskCard, ownerStyles } from "@/components/owner";
import { TEL } from "@/lib/contacts";
import RoadFront, { frontWidth, type RFParams } from "./RoadFront";
import { prisma } from "@/lib/prisma";
import { byId, data, mapPoints, shops, STATUS, verdict } from "@/lib/shops";
import { fmtTime, recentSince } from "@/lib/time";

export const dynamic = "force-dynamic";

const KIND: Record<string, string> = {
  start: "야장 시작", end: "정리 완료",
  yes_filed: "야장 해요 · 신고 함", yes_unfiled: "야장 해요 · 신고 아직", no: "야장 안 해요",
};

export default async function ShopPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string } & RFParams> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { done } = sp;
  const s = byId.get(decodeURIComponent(id));
  if (!s) notFound();
  const v = verdict(s);
  const tmark: Mark = s.st === "limit23" || s.st === "limit22" ? "x" : s.st === "limit23est" ? "warn" : s.st === "free" ? "ok" : "ask";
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

  const W = frontWidth(s.id, s.lon, s.lat);
  const enc = encodeURIComponent(s.id);
  const kind: TimeKind = s.st === "limit23" || s.st === "limit22" || s.st === "free" ? s.st : "other";
  const rfOpen = Object.keys(sp).some((k) => k.startsWith("rf_"));

  return (
    <main className="wrap shop">
      <p><Link href="/" className="muted">← 가게 찾기</Link></p>
      <OwnerPage>
        <h1 className="owner-name">{s.name}</h1>
        <p className="owner-addr">{s.addr}</p>
        <OwnerVerdict id={s.id} kind={kind} />
        {done === "no" && <p className="owner-done">✓ 「가게 밖 영업 안 할래요」로 기록했어요.</p>}

        <TaskCard icon="table" title={W != null ? <>가게 앞 길 폭 약 {Math.round(W * 10) / 10}m → 참고 도면 받기</> : <>가게 앞을 줄자로 재서 배치도 그리기</>}>
          <ActionButton a={{ label: "가게 앞 참고 도면 보기", href: `/shop/${enc}/plan`, icon: "print" }} />
          <CallButton num={TEL.roadNamhyeon.num} label="길 허가 전화" />
        </TaskCard>

        <TaskCard icon="clock" title="영업하는 날 → 시작·정리 한 번씩 누르기">
          {(done === "start" || done === "end") && <p className="owner-done">✓ {done === "start" ? "야장 시작" : "정리 완료"}을 기록했어요. 구청 화면에 바로 보여요.</p>}
          <form action="/api/checkin" method="post" className="owner-2btn">
            <input type="hidden" name="shopId" value={s.id} />
            <button className={`${ownerStyles.btn}`} name="kind" value="start" type="submit">야장 시작</button>
            <button className={`${ownerStyles.btn}`} name="kind" value="end" type="submit">정리 완료</button>
          </form>
        </TaskCard>

        <More label="점검표 전체 보기" testId="ck-more">
          <Checklist id={s.id} time={{ mark: tmark, text: v.head }} />
        </More>
        <More label="가게 앞 길 폭·예시 배치 계산" open={rfOpen} testId="front-more">
          <RoadFront id={s.id} lon={s.lon} lat={s.lat} sp={sp} />
        </More>
        <More label="구청 화면에 보이는 체크인 기록">
          <p className="muted">사장님이 스스로 알리는 운영 상태예요. 신고·허가를 증명하지 않고, 체크인을 안 했다고 위반이라는 뜻도 아니에요. <b>시연용 화면이라 누구나 누를 수 있어요.</b></p>
          {last ? (
            <table>
              <tbody>
                {recent.map((c) => (
                  <tr key={c.id}>
                    <td>{fmtTime(c.createdAt)}</td>
                    <td>{s.name}</td>
                    <td>{KIND[c.kind] ?? c.kind}</td>
                    <td>{st.short}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">아직 이 가게의 체크인이 없습니다.</p>
          )}
          <p><Link href="/gu">구청 화면 전체 보기 →</Link></p>
        </More>
        <More label="이 자리 정보 · 신고 순서 · 근거 조문 · 주변 가게">
          <p>{v.basis}</p>
          <h3>야장 전에 확인할 것</h3>
          <ol>
            <li>구청에 <b>옥외영업 신고</b> (관악구 조례 제4조)</li>
            <li>가게 밖 자리를 영업장으로 쓰면 <b>영업장 면적 변경신고</b> — 바꾼 날부터 7일 이내 (식품위생법 시행규칙 제43조)</li>
            <li>그 바깥 자리를 쓸 <b>정당한 사용 권한</b> 증명 서류 (같은 조)</li>
            <li>도로·인도 위라면 별도 허가가 필요할 수 있어 구청 확인</li>
          </ol>
          <p className="muted">문의: {data.ordin.dept}</p>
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
          <h3>근거 조문</h3>
          <div className="quote">{data.ordin.art5}</div>
          <div className="quote">{data.ordin.art4}</div>
          <div className="quote">식품위생법 시행규칙 {data.rule43}{"\n"}{data.rule43_head}</div>
          <p className="muted">
            <a href={data.ordin.url} target="_blank" rel="noreferrer">{data.ordin.name}</a> ({data.ordin.no}, {data.ordin.promulgated})
          </p>
          <h3>주변 가게</h3>
          <ShopMap points={mapPoints([s, ...near])} center={[s.lat, s.lon]} zoom={18} focus={[s.id]} height={320} />
        </More>

        <OwnerFoot>참고용이에요. 최종 결정은 구청이 해요.</OwnerFoot>
        <ActionBar
          primary={{ label: "가게 밖 영업 할래요 → 할 일 보기", href: `/shop/${enc}/ask` }}
          secondary={{ label: "안 할래요", post: "/api/checkin", fields: { shopId: s.id, kind: "no" } }} />
      </OwnerPage>
    </main>
  );
}
