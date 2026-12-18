// 자치구 화면 (5.4판 §5 · 6장 흐름, T-159 §7 정신 — 결론 먼저·표는 접기·숫자 한 줄)
// 흐름 (T-159 §8): ① 문서확인번호로 서류 확인 → ② 조례 → 규칙 확인 → ③ 신고 전환 현황 → ④ 판정 지도(그 가게 강조)·판정 근거
// ?shop={id} 로 들어오면 그 가게를 강조한다. 없으면 예시 가게(명문삼겹살).
import Link from "next/link";
import "./stack.css";
import GuMap from "@/components/GuMap";
import { getSettings, vworldKey } from "@/lib/settings";
import { outdoorZone } from "@/lib/roadfront";
import { SEOUL_STATUS } from "@/lib/seoul";
import Sources from "@/components/Sources";
import GuDocCheck from "./GuDocCheck";
import { sadangNow } from "@/lib/citydata";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Conversion, MyDocs, type SampleDoc } from "./BrowserRecords";
import { SAMPLE_SHOPS } from "@/lib/samples";
import { encodeDoc } from "@/lib/doccode";
import { FiledCount, SourcesModal, Tabs } from "./GuTabs";
import { byId, data, shops, unknownReason, verdict } from "@/lib/shops";
import s from "./gu.module.css";

export const dynamic = "force-dynamic";

const DEMO = [
  { id: "3200000-101-2012-00235", n: "명문삼겹살" },
  { id: "3200000-101-2001-11507", n: "알쌈생골뱅이" },
  { id: "3200000-101-2005-00498", n: "복돈이부추삼겹살" },
];

// 예시 신고 완료 가게의 바깥 구역 — 사장님 지도(page.tsx)와 같은 계산, 서버가 뜬 뒤 한 번만
type Zone = { id: string; area: number; ring: [number, number][] };
let ZONES: Zone[] | null = null;
function sampleZones(): Zone[] {
  ZONES ??= SAMPLE_SHOPS.filter((x) => x.status === "filed")
    .map((x) => ({ id: x.shopId, area: x.outdoorArea, ring: outdoorZone(x.lon, x.lat, x.outdoorArea) }))
    .filter((z): z is Zone => !!z.ring);
  return ZONES;
}
const KNOWN = shops.map((x) => x.id);
const PTS = Object.fromEntries(shops.map((x) => [x.id, [x.lon, x.lat] as [number, number]]));

/** 조례 제5조 — 판정에 해당하는 호 */
function ruleLine(st: string): { art: string; text: string } | null {
  if (st === "limit23" || st === "limit23est") return { art: "관악구 조례 제5조 제1호", text: "일반주거지역: 23:00부터 다음날 07:00까지" };
  if (st === "limit22") return { art: "관악구 조례 제5조 제2호", text: "전용주거지역: 22:00부터 다음날 06:00까지" };
  if (st === "free") return { art: "관악구 조례 제5조", text: "금지 지역(일반·전용주거)에 해당하지 않음" };
  return null;
}

/** 예시 가게(web: src/data/sample-filed-shops.json) — 없거나 깨져 있으면 0곳 */
async function sampleCounts(): Promise<{ filed: number; intent: number }> {
  try {
    const j = JSON.parse(await readFile(path.join(process.cwd(), "src", "data", "sample-filed-shops.json"), "utf-8")) as { shops?: { status?: string }[] };
    const list = Array.isArray(j.shops) ? j.shops : [];
    return { filed: list.filter((x) => x.status === "filed").length, intent: list.filter((x) => x.status === "intent").length };
  } catch {
    return { filed: 0, intent: 0 };
  }
}

export default async function GuPage({ searchParams }: { searchParams: Promise<{ shop?: string }> }) {
  const { shop: shopQ } = await searchParams;
  const sel = byId.get(shopQ ?? "") ?? byId.get(DEMO[0].id)!;
  const [now, sample, st] = await Promise.all([sadangNow(), sampleCounts(), getSettings()]);
  const c = data.counts;
  const unclear = shops.filter((x) => x.st === "unknown" || x.st === "limit23est");

  const v = verdict(sel);
  const rule = ruleLine(sel.st);
  const selUrl = (id: string) => `/gu?shop=${encodeURIComponent(id)}#map`;

  const filedSample = sample.filed;
  const sampleDocs: SampleDoc[] = SAMPLE_SHOPS.filter((x) => x.status === "filed").flatMap((x) => {
    const code = encodeDoc({ shopId: x.shopId, area: x.outdoorArea, issued: x.filedAt ?? "2026-12-01" });
    return code ? [{ code, name: x.name, area: x.outdoorArea, filedAt: x.filedAt }] : [];
  });

  return (
    <main className={s.dash} data-testid="gu-dash">
      <section className={s.mapPane} aria-label="판정 지도">
        <div className={s.mapBox}>
          <GuMap center={[sel.lat, sel.lon]} selId={sel.id} known={KNOWN} vworldKey={vworldKey()} defaultBasemap={st.basemap} pts={PTS} zones={sampleZones()} />
        </div>
        <div className={s.legendOv}>
          <b>사당오락 · 관악구 남현동</b>
          <span><i style={{ background: SEOUL_STATUS.limit23.color }} />밤 11시부터 금지</span>
          <span><i style={{ background: SEOUL_STATUS.free.color }} />시간 제한 없음</span>
          <span><i className={s.sq} />야장 신고 완료</span>
          <span><i style={{ background: "#b07800" }} />야장 신고 전</span>
          <span className={s.legendHint}>가게 점을 누르면 오른쪽에 판정 근거</span>
        </div>
      </section>

      <aside className={s.panel} aria-label="구청 확인">
        <h1 className={s.title}>야장 서류 확인 · 판정 지도</h1>
        <GuDocCheck />

        <ul className={s.stats} data-testid="gu-stats">
          <li><span>영업 음식점</span><b>{data.total}</b></li>
          <li><span>23시부터 금지</span><b className={s.red}>{c.limit23}</b></li>
          <li><span>시간 제한 없음</span><b className={s.green}>{c.free}</b></li>
          <li><span>신고 완료</span><b data-k="filed-stat"><FiledCount sample={filedSample} /></b></li>
        </ul>

        <section className={s.basis} id="basis" data-shop={sel.id}>
          <div className={s.basisHead}>
            <b>판정 근거 — {sel.name}</b>
            <span className={s.pick}>{DEMO.map((d) => <Link key={d.id} href={selUrl(d.id)} className={d.id === sel.id ? s.on : s.off} aria-current={d.id === sel.id ? "true" : undefined}>{d.n}</Link>)}</span>
          </div>
          <ol className={s.chain}>
            <li><span className="muted">용도지역</span><b>{sel.zones.length ? sel.zones.join(" · ") : "확인 필요"}</b></li>
            <li><span className="muted">{rule ? rule.art : "조례"}</span><b>{rule ? rule.text : unknownReason(sel)}</b></li>
            <li><span className="muted">판정</span><b className={sel.st === "free" ? s.green : s.red}>{v.head}</b></li>
          </ol>
        </section>

        <Tabs tabs={[
          { k: "docs", label: "최근 들어온 서류", body: <MyDocs samples={sampleDocs} /> },
          { k: "conv", label: "신고 전환", body: <Conversion sample={sample} /> },
          { k: "rules", label: "조례 규칙", body: (
            <div className={s.rules}>
              <p>조례 조문에서 구역·시간·조건을 판정 규칙으로 뽑고, 담당자가 원문과 나란히 놓고 확인합니다. 같은 서류엔 같은 답이 나옵니다.</p>
              <div className="quote">{data.ordin.art5}</div>
              <p className={s.small}><a href={data.ordin.url} target="_blank" rel="noreferrer">{data.ordin.name}</a> ({data.ordin.no}, {data.ordin.promulgated})</p>
              <Link className="btn go" href="/gu/rules">조례 → 규칙 확인 화면</Link>
            </div>
          ) },
        ]} />

        <SourcesModal>
          <div className="card">
            <b>지금 사당역 인파</b> <span className="muted">서울시 실시간 도시데이터 · {now.live ? "방금 조회" : now.note}</span>
            <p>{now.min.toLocaleString()}~{now.max.toLocaleString()}명 · {now.lvl} <span className="muted">(관측 {now.time} · 사당역 일대, 가게별 손님 수 아님)</span></p>
          </div>
          {unclear.length > 0 && <p className="muted">확인 필요 {unclear.length}곳 — 용도지역을 받지 못한 자리입니다.</p>}
          <Sources />
        </SourcesModal>
      </aside>
    </main>
  );
}
