import Link from "next/link";
import { notFound } from "next/navigation";
import ShopMap from "@/components/ShopMap";
import Checklist, { type Mark } from "@/components/Checklist";
import OwnerVerdict, { type TimeKind } from "@/components/OwnerVerdict";
import { ActionButton, CallButton, More, OwnerFoot, OwnerPage, TaskCard } from "@/components/owner";
import { TEL } from "@/lib/contacts";
import OwnerClear from "@/components/OwnerClear";
import SampleNotice from "@/components/SampleNotice";
import TwoSteps from "@/components/TwoSteps";
import SaveShop from "@/components/SaveShop";
import ChecklistGate from "@/components/ChecklistGate";
import { SAMPLE_BY_ID } from "@/lib/samples";
import RoadFront, { frontWidth, type RFParams } from "./RoadFront";
import { data, getShopAny, mapPoints, shops, verdictAny } from "@/lib/shops";

export const dynamic = "force-dynamic";


export default async function ShopPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string } & RFParams> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { done } = sp;
  const s = await getShopAny(decodeURIComponent(id)); // 서울 전체 (T-181)
  if (!s) notFound();
  const v = verdictAny(s);
  const ss = s.seoulSt;
  const tmark: Mark = ss === "limit23" || ss === "limit22" ? "x" : s.st === "limit23est" || ss === "disc" || ss === "plan" ? "warn" : ss === "free" ? "ok" : "ask";
  const near = !s.pilot ? [] : shops
    .filter((o) => o.id !== s.id)
    .map((o) => ({ o, d: Math.hypot((o.lat - s.lat) * 111000, (o.lon - s.lon) * 88000) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 40)
    .map((x) => x.o);

  const W = frontWidth(s.id, s.lon, s.lat);
  const enc = encodeURIComponent(s.id);
  const kind: TimeKind = ss === "unknown" ? "other" : ss;
  const rfOpen = Object.keys(sp).some((k) => k.startsWith("rf_"));

  return (
    <main className="wrap shop">
      <p><Link href="/" className="muted">← 가게 찾기</Link></p>
      <OwnerPage>
        <div className="owner-name-row"><h1 className="owner-name">{s.name}</h1>{!SAMPLE_BY_ID.has(s.id) && <SaveShop shopId={s.id} name={s.name} />}</div>
        <p className="owner-addr">{s.addr}</p>
        <TwoSteps now={2} />
        <SampleNotice shopId={s.id} />
        <OwnerVerdict id={s.id} kind={kind} steps={false} gu={s.gu} />
        {done === "no" && <p className="owner-done">✓ 「야장 안 할래요」로 기록했어요.</p>}

        <TaskCard icon="table" title={W != null ? <>가게 앞 길 폭 약 {Math.round(W * 10) / 10}m → 참고 도면 받기</> : <>가게 앞을 줄자로 재서 배치도 그리기</>}>
          <ActionButton a={{ label: "가게 앞 참고 도면 보기", href: `/shop/${enc}/plan`, icon: "print" }} />
          {s.pilot ? <CallButton num={TEL.roadNamhyeon.num} label="길 허가 전화" /> : <p className="owner-lead">길에 테이블을 놓는 허가는 {s.gu} 도로 담당 부서에 물어보세요.</p>}
        </TaskCard>

        {(kind === "limit23" || kind === "limit22") && (
          <TaskCard icon="clock" title={<>밤 {kind === "limit23" ? "10시 30분" : "9시 30분"}에 「30분 뒤 종료」 알림을 드려요</>}>
            <p className="owner-lead">조례상 가게 밖 영업이 끝나는 {kind === "limit23" ? "밤 11시" : "밤 10시"} 30분 전이에요. 「가게 밖 영업 할래요」를 고르면 내 보고서에서 받아요.</p>
          </TaskCard>
        )}

        <More label="점검표 전체 보기" testId="ck-more">
          <Checklist id={s.id} time={{ mark: tmark, text: v.head }} />
        </More>
        <More label="가게 앞 길 폭·예시 배치 계산" open={rfOpen} testId="front-more">
          <RoadFront id={s.id} lon={s.lon} lat={s.lat} sp={sp} />
        </More>
        {!s.pilot && (
          <More label="이 자리 정보 · 신고 순서 · 구 조례">
            <p>{v.basis}</p>
            <h3>야장 전에 확인할 것</h3>
            <ol>
              <li>{s.gu} 위생 담당에 <b>옥외영업(가게 밖 영업) 신고</b> 여부 확인</li>
              <li>가게 밖 자리를 영업장으로 쓰면 <b>영업장 면적 변경신고</b> — 바꾼 날부터 7일 이내 (식품위생법 시행규칙 제43조)</li>
              <li>그 바깥 자리를 쓸 <b>정당한 사용 권한</b> 증명 서류 (같은 조)</li>
              <li>길·인도 위라면 <b>도로점용 허가</b> — {s.gu} 도로 담당 확인</li>
            </ol>
            <table>
              <tbody>
                <tr><th>구 조례</th><td>{s.ord ? `${s.ord.name} — ${s.ord.label}` : `${s.gu} — 확인된 옥외영업 조례 없음`}</td></tr>
                <tr><th>업종</th><td>{s.kind}</td></tr>
                <tr><th>주소</th><td>{s.addr}</td></tr>
              </tbody>
            </table>
          </More>
        )}
        {s.pilot &&         <More label="이 자리 정보 · 신고 순서 · 근거 조문 · 주변 가게">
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
        </More>}

        <OwnerFoot>참고용이에요. 최종 결정은 구청이 해요.</OwnerFoot>
        <OwnerClear />
        {!SAMPLE_BY_ID.has(s.id) && <ChecklistGate shopId={s.id} name={s.name} href={`/shop/${enc}/apply?step=1`} />}
      </OwnerPage>
    </main>
  );
}
