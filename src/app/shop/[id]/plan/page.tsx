// 가게 앞 참고 도면 (5.4판 §4-1, T-154) — 도로점용 허가 신청(별지 제24호) 설계도면의 출발점.
// 공공 계획도로·소화전 자료로 그린 참고 도면이다 — 측량 성과 아님, 고정 문구 「실측 후 확인 필요」.
// 사장님이 실측해 고치고 직접 낸다. 문서확인번호·QR 은 넣지 않는다(계획 단계).
import Link from "next/link";
import { notFound } from "next/navigation";
import { getShopAny, shops } from "@/lib/shops";
import { frontCheck, fromUV, frontOf, planGeo, HYD_R, KEEP, layout, toUV, type Front, type Pt } from "@/lib/roadfront";
import { ActionBar, More, OwnerPage } from "@/components/owner";
import DocCode from "@/components/DocCode";
import PlanPrint from "@/components/PlanPrint";
import ShapeDrawing from "@/components/ShapeDrawing";
import AutoPrint from "@/components/AutoPrint";
import type { RFParams } from "../RoadFront";
import s from "./plan.module.css";

export const dynamic = "force-dynamic";

const cache = new Map<string, Front | null>();
const f1 = (x: number) => (Math.round(x * 10) / 10).toString();
const f2 = (x: number) => (Math.round(x * 100) / 100).toString();
function num(v: string | undefined, def: number, lo: number, hi: number) {
  const x = Number(v);
  return v != null && v !== "" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : def;
}

export default async function PlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<RFParams & { print?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const shop = await getShopAny(decodeURIComponent(id));
  if (!shop) notFound();
  if (!cache.has(shop.id)) cache.set(shop.id, frontOf(shop.lon, shop.lat));
  const f0 = cache.get(shop.id)!;
  const f = f0 && frontCheck(f0).ok ? f0 : null; // T-193 안전장치 — 엉뚱한 도로면 도면을 그리지 않음
  const back = `/shop/${encodeURIComponent(shop.id)}`;
  const today = new Date().toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" });

  const head = (
    <header className={s.head}>
      <p className={s.kind}>가게 앞 참고 도면 · 길에 테이블 놓는 허가 신청에 붙이는 그림</p>
      <h1 className={s.title}>{shop.name}</h1>
      <p className={s.meta}>{shop.addr.replace("서울특별시 ", "").replace(/\s*\(.*$/, "")}</p>
      <div className={s.stamp} data-testid="plan-stamp">실측 후 확인 필요</div>
    </header>
  );

  // 도로 자료가 없거나 미덥지 않은 가게: 줄자로 잰 가로·세로(rf_L·rf_D)가 오면 단순 사각 도면 (T-199)
  const mL = num(sp.rf_L, 0, 0, 30) || null, mD = num(sp.rf_D, 0, 0, 10) || null;
  const manSvg = mL && mD ? (
              <svg viewBox="0 0 400 300" role="img" aria-label={`가게 앞 참고 도면 — 가로 ${mL}m, 세로 ${mD}m`} data-testid="plan-svg">
                {(() => { const k = Math.min(340 / mL, 120 / Math.max(mD, 1)); const x0 = 200 - (mL * k) / 2; return (<>
                  <rect width={400} height={300} fill="#fff" />
                  <rect x={x0} y={30} width={mL * k} height={90} fill="#f4f2ec" stroke="#1c1d1f" strokeWidth={1.5} />
                  <text x={200} y={75} textAnchor="middle" dominantBaseline="central" fontSize={19} fontWeight={700}>가게</text>
                  <rect x={x0} y={120} width={mL * k} height={mD * k} fill="rgba(46,160,67,.22)" stroke="#2ea043" strokeWidth={2} data-testid="plan-area" />
                  <text x={200} y={120 + mD * k + 22} textAnchor="middle" fontSize={17} fontWeight={700} fill="#1a6b2c">가로 {mL}m × 세로 {mD}m = {Math.round(mL * mD * 10) / 10}㎡</text>
                  <text x={8} y={292} fontSize={14} fill="#6e6b63">실측 후 확인 필요 · 도로 중심선 거리는 실측해서 적으세요</text>
                </>); })()}
              </svg>
  ) : null;
  const embed = (sp as { embed?: string }).embed === "1";
  const embedCss = <style>{`header.top,.noprint,footer{display:none!important}body{background:#fff}main{padding:0!important;margin:0!important;max-width:none!important}figure{margin:0}figure svg{width:100%;height:auto;display:block}`}</style>;
  if (embed && !f) {
    return <main data-embed="1">{embedCss}{manSvg ? <figure>{manSvg}</figure> : <p style={{ padding: 16, fontSize: 15 }}>가게 앞 도로 자료가 없어 자동 도면을 그리지 않았어요 — 실측 도면을 받아 확인하세요.</p>}</main>;
  }
  if (!f) {
    return (
      <main className={`wrap ${s.page}`}>
        <p className="noprint"><Link href={back} className="muted" style={{ fontSize: 18 }}>← 가게 화면</Link></p>
        {head}
        {mL && mD ? (
          <>
            <p className={s.tape} data-testid="plan-tape">모양 자료 없음 — 입력값으로 그림 · 실측 후 고쳐 내세요</p>
            <figure className={s.fig}>
              {manSvg}
            </figure>
            <table className={s.tbl}><tbody>
              <tr><th>도로 중심선 → 바깥 자리 바깥 끝</th><td>실측해서 적으세요 ______ m</td></tr>
              <tr><th>도로 중심선 → 가게 앞 경계</th><td>실측해서 적으세요 ______ m</td></tr>
            </tbody></table>
            <DocCode shopId={shop.id} area={Math.round(mL * mD * 10) / 10} name={shop.name} save />
            <PlanPrint shopId={shop.id} name={shop.name} addr={shop.addr} area={Math.round(mL * mD * 10) / 10} scale="약 1:60 (1,200분의 1 이상)" center="도로 자료 없음 — 실측해서 적으세요 ______ m">{manSvg}</PlanPrint>
            <ActionBar primary={{ label: "인쇄 / PDF 저장", print: true, icon: "print" }} />
            {sp.print === "1" && <AutoPrint />}
          </>
        ) : (
          <div className="card" data-testid="plan-none"><b>가게 앞 도로 정보가 없어요</b> — 줄자로 재 보시고 구청에 확인하세요. 도시계획 도로 자료에 없는 골목일 수 있어 자동 도면을 그리지 않았어요.</div>
        )}
      </main>
    );
  }

  const W = f.width.med;
  const L = num(sp.rf_L, 6, 1, 30);
  const a = num(sp.rf_a, 1.2, 0.3, 5);
  const b = num(sp.rf_b, 0.7, 0.3, 5);
  const g = num(sp.rf_g, 0.91, 0, 5);
  const seats = Math.round(num(sp.rf_s, 2, 1, 12));
  const share = sp.rf_share !== "no";
  const Din = sp.rf_D ? num(sp.rf_D, 0, 0.1, 20) : undefined;
  const hydUV = f.hydrants.map((h) => toUV(f, h));
  const lay = layout({ W, L, D: Din, a, b, g, seats, share }, hydUV);
  const tables = lay.tables.filter((t) => t.ok);

  // 가게 전면을 가로(왼→오), 도로 쪽을 아래로 돌려 그린다 (u = 전면 방향, v = 도로 안쪽)
  const u0 = -L / 2 - 6, u1 = L / 2 + 6, v0 = -4, v1 = Math.max(W, lay.D) + 2.5;
  const PXW = 400;
  const k = PXW / (u1 - u0);
  const PXH = Math.round((v1 - v0) * k);
  const X = (u: number) => (u - u0) * k;
  const Y = (v: number) => (v - v0) * k;
  const P = (p: Pt) => { const [u, v] = toUV(f, p); return `${X(u).toFixed(1)},${Y(v).toFixed(1)}`; };
  const path = (pts: Pt[], close = true) => `M${pts.map(P).join("L")}${close ? "Z" : ""}`;
  const box = (ua: number, ub: number, va: number, vb: number) => ({ x: X(ua), y: Y(va), width: (ub - ua) * k, height: (vb - va) * k });
  // 북쪽 방향 (그림 좌표)
  const nAng = (Math.atan2(f.n[1], f.t[1]) * 180) / Math.PI;
  const sb = W > 8 ? 5 : 2;

  const dimV = (u: number, va: number, vb: number, label: string, id: string, right = false) => (
    <g data-testid={id}>
      <line x1={X(u)} y1={Y(va)} x2={X(u)} y2={Y(vb)} stroke="#1c1d1f" strokeWidth={1.2} markerStart="url(#ar)" markerEnd="url(#ar)" />
      <line x1={X(u) - 6} y1={Y(va)} x2={X(u) + 6} y2={Y(va)} stroke="#1c1d1f" />
      <line x1={X(u) - 6} y1={Y(vb)} x2={X(u) + 6} y2={Y(vb)} stroke="#1c1d1f" />
      <text x={right ? X(u) - 8 : X(u) + 8} textAnchor={right ? "end" : "start"} y={(Y(va) + Y(vb)) / 2} fontSize={19} dominantBaseline="central" fontWeight={700} stroke="#fff" strokeWidth={4} paintOrder="stroke">{label}</text>
    </g>
  );

  // 실제 필지 모양(남현동, T-213) — 있으면 그 도면을 쓴다
  const geo = shop.pilot ? planGeo(shop.lon, shop.lat, shop.land?.geo, shops.filter((o) => o.id !== shop.id).map((o) => ({ lon: o.lon, lat: o.lat, geo: o.land?.geo }))) : null;
  const shapeSvg = geo ? <ShapeDrawing geo={geo} L={L} D={lay.none ? null : lay.D} T={tables.length} /> : null;
  const roadSvg = (
        <svg viewBox={`0 0 ${PXW} ${PXH}`} role="img" aria-label={`${shop.name} 가게 앞 참고 도면 — 도로 폭 약 ${f1(W)}m, 가게 앞 길이 ${f1(L)}m`} data-testid="plan-svg">
          <defs>
            <clipPath id="pc"><rect width={PXW} height={PXH} /></clipPath>
            <marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9Z" fill="#1c1d1f" /></marker>
            <pattern id="ph" width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width={8} height={8} fill="rgba(110,107,99,.10)" /><line x1={0} y1={0} x2={0} y2={8} stroke="#6e6b63" strokeWidth={1.5} />
            </pattern>
          </defs>
          <rect width={PXW} height={PXH} fill="#fff" />
          <g clipPath="url(#pc)">
            <path d={f.roads.map((r) => path(r)).join("")} fill="#ececec" fillRule="evenodd" stroke="#6e6b63" strokeWidth={1} />
            {/* 가게(건물 쪽) */}
            <rect {...box(-L / 2, L / 2, v0, 0)} fill="#f4f2ec" stroke="#1c1d1f" strokeWidth={1.5} />
            <text x={X(0)} y={Y(v0 * 0.7)} fontSize={19} fontWeight={700} textAnchor="middle" dominantBaseline="central">가게</text>
            {lay.band[1] > lay.band[0] && <rect {...box(u0, u1, lay.band[0], lay.band[1])} fill="url(#ph)" stroke="#6e6b63" strokeDasharray="5 4" />}
            {lay.band[1] > lay.band[0] && <text x={X(u0) + 6} y={Y((lay.band[0] + lay.band[1]) / 2)} fontSize={19} fontWeight={700} textAnchor="start" dominantBaseline="central" stroke="#fff" strokeWidth={4} paintOrder="stroke">비워 둘 폭 {KEEP}m</text>}
            {lay.D > 0 && !lay.none && <>
              <rect {...box(-L / 2, L / 2, 0, lay.D)} fill="rgba(46,160,67,.22)" stroke="#2ea043" strokeWidth={2} data-testid="plan-area" />
              {tables.map((t, i) => <rect key={i} {...box(t.u, t.u + a, t.v, t.v + b)} fill="#fff" stroke="#1c1d1f" />)}
            </>}
            {f.hydrants.map((h, i) => {
              const [u, v] = toUV(f, h);
              return <g key={i}><circle cx={X(u)} cy={Y(v)} r={HYD_R * k} fill="rgba(230,126,34,.15)" stroke="#e67e22" strokeDasharray="5 3" /><circle cx={X(u)} cy={Y(v)} r={5} fill="#e67e22" /><text x={X(u) + 8} y={Y(v) - 8} fontSize={17}>소화전</text></g>;
            })}
            {f.front.map((ln, i) => <path key={i} d={path(ln, false)} fill="none" stroke="#c8341e" strokeWidth={3} />)}
          </g>
          {/* 치수선 */}
          <g data-testid="dim-L">
            <line x1={X(-L / 2)} y1={Y(-0.8)} x2={X(L / 2)} y2={Y(-0.8)} stroke="#1c1d1f" strokeWidth={1.2} markerStart="url(#ar)" markerEnd="url(#ar)" />
            <text x={X(0)} y={Y(-0.8) - 8} fontSize={19} fontWeight={700} textAnchor="middle" stroke="#f4f2ec" strokeWidth={4} paintOrder="stroke">가게 앞 길이 {f1(L)}m</text>
          </g>
          {dimV(L / 2 + 5, 0, W, `도로 폭 약 ${f1(W)}m`, "dim-W", true)}
          {lay.Dmax >= 0.5 && dimV(-L / 2 - 4.5, 0, lay.Dmax, `남는 폭 ${f2(lay.Dmax)}m`, "dim-R")}
          {lay.D > 0 && !lay.none && <text x={X(0)} y={Y(lay.D) + 16} fontSize={19} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="#1a6b2c" stroke="#fff" strokeWidth={4} paintOrder="stroke">점용 {f1(lay.area)}㎡</text>}
          <g transform={`translate(${PXW - 26},26) rotate(${nAng})`}>
            <path d="M14,0 L-6,-6 L-2,0 L-6,6Z" fill="#1c1d1f" />
          </g>
          <text x={PXW - 26} y={52} fontSize={16} textAnchor="middle">북</text>
          <g>
            <line x1={14} y1={PXH - 14} x2={14 + sb * k} y2={PXH - 14} stroke="#1c1d1f" strokeWidth={3} />
            <text x={14} y={PXH - 22} fontSize={17}>{sb}m</text>
          </g>
        </svg>
  );
  if (embed) return <main data-embed="1">{embedCss}<figure>{shapeSvg ?? roadSvg}</figure></main>;
  return (
    <main className={`wrap ${s.page}`}>
      <OwnerPage>
      <p className="noprint"><Link href={back} className="muted" style={{ fontSize: 18 }}>← 가게 화면</Link></p>
      {head}

      <p className={s.tape} data-testid="plan-tape">줄자로 재서 고친 뒤 내세요</p>
      <figure className={s.fig}>
        {shapeSvg ?? roadSvg}
        <figcaption className={`${s.cap} noscreen-sm`}>회색 = 도시계획 도로 · 빨간 선 = 가게 전면(자동 계산) · 녹색 = 점용 면적(예시) · 빗금 = 비워 둘 통행 폭 · 주황 = 소화전(주변은 구청 확인)</figcaption>
      </figure>

      <p className={s.photo}><b>가게 정면·왼쪽·오른쪽 사진을 찍어 바깥 자리 위치를 표시해 함께 내세요.</b></p>
      <More label="치수·계산 더 보기">
      <table className={s.tbl}>
        <tbody>
          <tr><th>가게</th><td>{shop.name}{shop.jibun ? ` · 지번 ${shop.jibun.replace("서울특별시 ", "")}` : ""} · 작성 {today}</td></tr>
          <tr><th>도로 중심선 거리</th><td>중심선 → 가게 앞 경계 약 {f1(W / 2)}m · 중심선 → 바깥 자리 바깥 끝 약 {f1(Math.max(0, W / 2 - lay.D))}m (계획도로 폭 기준 — 실측 _______ m)</td></tr>
          <tr><th>축척</th><td>A4 인쇄 기준 약 1:{Math.round(((u1 - u0) * 1000) / 180)} (1,200분의 1 이상)</td></tr>
          <tr><th>그림 색</th><td>회색 = 도시계획 도로 · 빨간 선 = 가게 앞(자동 계산) · 녹색 = 점용 면적(예시) · 빗금 = 비워 둘 폭 · 주황 = 소화전</td></tr>
          <tr><th>도로 폭</th><td>약 {f1(W)}m (도시계획 도로 경계 기준, 범위 {f1(f.width.min)}~{f1(f.width.max)}m) — 실측 _______ m</td></tr>
          <tr><th>비워 둘 통행 폭</th><td>{KEEP}m (보·차도 혼용 골목, 서울시 옥외영업장 도로점용 가이드라인(안)) · 보도 있는 길이면 유효 보도폭 2.0m</td></tr>
          <tr><th>남는 폭</th><td>{f1(lay.R)}m{share ? ` · 맞은편과 반씩 나누면(가정, 구청 확인) ${f2(lay.Dmax)}m` : ""}</td></tr>
          <tr><th>가게 앞 길이</th><td>{f1(L)}m (예시) — 실측 _______ m</td></tr>
          <tr><th>점용 면적</th><td>{lay.none ? "평소엔 펼 공간 없음 — 차량통제 행사·구청 예외일 때만, 구청 확인" : `${f1(L)}m × ${f2(lay.D)}m = ${f1(lay.area)}㎡ (예시) · 테이블 ${tables.length}개 ${lay.seatsShown}석`} — 실측 _______ ㎡</td></tr>
          <tr><th>시설물</th><td>{f.hydrants.length ? `반경 50m 안 소화전 ${f.hydrants.length}곳 (주변 ${HYD_R}m 음영)` : "근처 소화전 없음"} · 버스 정류소·횡단보도·점자블록·건물 출입구는 현장에서 표시</td></tr>
        </tbody>
      </table>

      <div className={s.guide}>
        <p>이 도면은 공공 지적도·도시계획 도로 자료로 그린 참고 도면입니다. 측량 성과가 아니며 허가 범위가 아닙니다. 실제로 재서 고친 뒤 사장님이 직접 서명해 도로점용 허가 신청서(도로법 시행규칙 별지 제24호)에 첨부하세요. 실제 범위는 구청 도로점용 허가로 정해집니다.</p>
      </div>

      </More>
      <DocCode shopId={shop.id} area={lay.none ? 0 : Math.round(lay.area * 10) / 10} name={shop.name} save />
      <p className="foot-disc">참고용 도면이에요. 측량 결과·허가 범위가 아니고, 최종 결정은 구청이 해요.</p>
      <PlanPrint shopId={shop.id} name={shop.name} addr={shop.addr} area={lay.none ? null : Math.round(lay.area * 10) / 10}
        scale={`약 1:${Math.round(((u1 - u0) * 1000) / 180)} (1,200분의 1 이상)`}
        center={`중심선 → 가게 앞 경계 약 ${f1(W / 2)}m · 중심선 → 바깥 자리 끝 약 ${f1(Math.max(0, W / 2 - lay.D))}m (계획도로 폭 기준, 실측 ____ m)`}>{shapeSvg ?? roadSvg}</PlanPrint>
      <ActionBar primary={{ label: "인쇄 / PDF 저장", print: true, icon: "print" }} />
      {sp.print === "1" && <AutoPrint />}
      </OwnerPage>
    </main>
  );
}
