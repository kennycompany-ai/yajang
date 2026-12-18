// 야장 신청 — 모달 하나 안의 5단계 (T-199). 옛 경로(ask·report)는 여기로 온다.
// ① 사전 점검 → ② 도면 그리기 → ③ 도로·땅 사용 허가 → ④ 영업장 면적 변경신고 → ⑤ 지킬 것
// 기준: 최종기획안 5.5 §4-2~4-5 · lib/report PACKAGE·PENALTY · src/data/checklist.json
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Src from "@/components/Src";
import { CHECK_DISCLAIMER, CHECK_LEGEND, checkRows, type Mark, type Row } from "@/components/Checklist";
import { CallButton, PlainTerm, ownerStyles as o, Icon } from "@/components/owner";
import { FORMS, LINKS, TEL } from "@/lib/contacts";
import { alertOf, PENALTY } from "@/lib/report";
import { korTime } from "@/lib/profile";
import { getShopAny, verdictAny } from "@/lib/shops";
import ApplyFrame, { AlarmOn, DocMark, DoneCheck, type StepMeta } from "./ApplyFrame";
import Step2Plan from "@/components/steps/Step2Plan";
import { judgeLand, type LandVerdict } from "@/lib/landJudge";
import Step3Permit from "@/components/steps/Step3Permit";
import Step4Report from "@/components/steps/Step4Report";
import s from "./apply.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "야장 신청 — 야장 길잡이", robots: { index: false } };

const STEPS: StepMeta[] = [
  { n: 1, short: "사전 점검", title: "① 사전 점검", todo: "❌·⚠ 칸부터 읽고, 걸리는 점을 먼저 풀어요" },
  { n: 2, short: "도면", title: "② 도면 그리기", todo: "가게 앞을 줄자로 재서 테이블 놓을 자리를 그려요" },
  { n: 3, short: "땅 허가", title: "③ 도로·땅 사용 허가", todo: "가게 앞 땅을 쓸 권한을 받아요 (길이면 구청, 건물 땅이면 주인)" },
  { n: 4, short: "면적 신고", title: "④ 영업장 면적 변경신고", todo: "바깥 자리를 넣어 가게 넓이가 바뀐 것을 구청에 신고해요" },
  { n: 5, short: "지킬 것", title: "⑤ 지킬 것", todo: "신고한 뒤 매일 지킬 것을 보고, 금지 시각 알림을 켜요" },
];
const ICON: Record<Mark, string> = { x: "❌", warn: "⚠", ask: "⬜", ok: "✔" };
const GROUP: { m: Mark; head: string }[] = [
  { m: "x", head: "안 되는 것" },
  { m: "warn", head: "재 보거나 확인할 것" },
  { m: "ask", head: "사장님·구청 확인" },
  { m: "ok", head: "걸리는 점 없음" },
];
const F = ({ f }: { f: string }) => <span className={s.f}>[{f}]</span>;

export default async function ApplyPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string; front?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const shop = await getShopAny(decodeURIComponent(id));
  if (!shop) notFound();
  const base = `/shop/${encodeURIComponent(shop.id)}`;
  const n = Number(sp.step);
  const step = Number.isInteger(n) && n >= 1 && n <= 5 ? n : 1;
  const gwanak = shop.gu === "관악구";
  const guName = shop.gu ? `${shop.gu}청` : "구청";
  const v = verdictAny(shop);
  const ss = shop.seoulSt;
  const tmark: Mark = ss === "limit23" || ss === "limit22" ? "x" : shop.st === "limit23est" || ss === "disc" || ss === "plan" ? "warn" : ss === "free" ? "ok" : "ask";
  const { rows, real } = checkRows(shop.id, { mark: tmark, text: v.head });
  const b8 = rows.find((r) => r.code === "B8");
  const land = judgeLand(shop); // T-201 자동 판정 (남현동 보유 자료)
  // 판정 못 했으면 사장님이 직접 고른 값(?front=road|private)
  const front: "road" | "private" | "unknown" = land.verdict !== "unknown" ? land.verdict : sp.front === "road" || sp.front === "private" ? sp.front : "unknown";
  void b8; void real;
  const al = alertOf(shop);

  const docsCard = <DocsList shopId={shop.id} gwanak={gwanak} guName={guName} front={front} />;

  let body: React.ReactNode;
  if (step === 1) {
    const cnt = (m: Mark) => rows.filter((r) => r.mark === m).length;
    body = (
      <>
        <p className={s.sum} data-testid="ck-sum">
          {GROUP.map((g) => <span key={g.m} className={`${s.sumB} ${s[`m_${g.m}`]}`} title={CHECK_LEGEND[g.m]}>{ICON[g.m]} {cnt(g.m)}</span>)}
        </p>
        {!real && <p className={s.note} data-testid="ck-generic">이 가게는 자동 판정 준비 중이에요 — {shop.gu || "구"} 조례 시간과 바깥 조리만 판정했고, 나머지는 ⬜ 확인 칸이에요.</p>}
        {GROUP.map((g) => {
          const list = rows.filter((r) => r.mark === g.m);
          if (!list.length) return null;
          return (
            <section key={g.m} className={s.group} data-mark={g.m}>
              <h3 className={s.gHead}>{ICON[g.m]} {g.head} <span className={s.gN}>{list.length}</span></h3>
              <ul className={s.rows}>{list.map((r) => <CheckLine key={r.code + r.item} r={r} />)}</ul>
            </section>
          );
        })}
        <p className={s.note}>{CHECK_DISCLAIMER} ✔ 는 그 항목에서 걸리는 점이 없다는 뜻이고 허가를 보장하지 않아요.</p>
        <section className={s.docsInline} data-testid="docs-card">{docsCard}</section>
      </>
    );
  } else if (step === 2) {
    body = <Step2Plan shopId={shop.id} />;
  } else if (step === 3) {
    body = (
      <>
        <LandBadge land={land} front={front} base={base} />
        <Step3 shopId={shop.id} front={front} gwanak={gwanak} guName={guName} base={base} />
      </>
    );
  } else if (step === 4) {
    body = <Step4Report shopId={shop.id} />;
  } else {
    body = <Step5 shopId={shop.id} al={al} timeHead={v.head} />;
  }

  return (
    <main className={`wrap ${s.page}`}>
      <div className={o.root}>
        <p className={s.back}><Link href={base}>← {shop.name}</Link></p>
        <ApplyFrame shopId={shop.id} name={shop.name} base={base} step={step} steps={STEPS} explicit={sp.step != null} docsCard={step === 1 ? null : docsCard}>
          {body}
        </ApplyFrame>
      </div>
    </main>
  );
}

function CheckLine({ r }: { r: Row }) {
  return (
    <li className={`${s.row} ${s[`m_${r.mark}`]}`} data-code={r.code}>
      <span className={s.rIco} aria-label={CHECK_LEGEND[r.mark]}>{ICON[r.mark]}</span>
      <span className={s.rTxt}>
        <b>{r.item}</b>
        <span className={s.rLine}>{r.text} <Src k={r.src} calc={`근거 ${r.f}`} /></span>
      </span>
    </li>
  );
}

/** 신고에 필요한 서류 — 만들어 드림 / 직접 준비 (① 끝 · 「내 서류」) */
function DocsList({ shopId, gwanak, guName, front = "unknown" }: { shopId: string; gwanak: boolean; guName: string; front?: "road" | "private" | "unknown" }) {
  // T-201b: 판정이 있으면 해당 없는 줄을 흐리게 — road 면 땅 사용 서류, private 면 도로점용 서류
  const off = (k: string) => (front === "road" && k === "landUse") || (front === "private" && (k === "road24" || k === "roadPermit"));
  const offWhy = front === "road" ? "해당 없음(가게 앞이 도로)" : "해당 없음(가게 앞이 건물 땅)";
  const made: { k: string; name: string; where: string; f: string; src: string[] }[] = [
    { k: "check", name: "사전 점검표", where: "서울 사전확인 체크리스트 칸을 채운 것 — ①", f: "F-900", src: ["checklist_form"] },
    { k: "plan", name: "가게 앞 참고 도면 (배치도·위치도)", where: "②에서 그려요", f: "F-822·836·883", src: ["vworld_base"] },
    { k: "road24", name: "도로점용허가 신청서 초안 (별지 제24호) + 설계도면", where: "③에서 — 가게 앞이 길일 때", f: "F-816·835·836", src: ["form24", "road_permit"] },
    { k: "draft41", name: "영업신고사항 변경신고서 초안 (별지 제41호)", where: "④에서 — 면적 자동·문서확인번호", f: "F-214·822", src: ["form41"] },
  ];
  const own: { k: string; name: string; where: string; f: string; src: string[] }[] = [
    { k: "roadPermit", name: "도로점용 허가증", where: "위 신청서를 구청 도로 담당에 내고 받음 (5일) — ③", f: "F-816·836", src: ["road_permit"] },
    { k: "landUse", name: "(가게 앞이 건물 땅이면) 사용계약서 + 등기사항증명서", where: "땅 주인 · 인터넷등기소. 집합건물은 관리단 전용사용 확인서", f: "F-214·822·900", src: ["gwanak_land", "checklist_form"] },
    { k: "photo", name: "바깥 자리 사진", where: "직접 찍어요", f: "F-822", src: [] },
    { k: "insure", name: "(실내+바깥 100㎡ 이상이면) 재난배상책임보험 가입 증명", where: "보험사", f: "F-907", src: [] },
  ];
  return (
    <div className={s.docs}>
      <h3 className={s.dHead}>신고에 필요한 서류</h3>
      <p className={s.dCap}>야장 길잡이가 만들어 드려요</p>
      <ul className={s.dList}>
        {made.map((d) => (
          <li key={d.k} className={off(d.k) ? "doc-off" : undefined} data-off={off(d.k) || undefined}><DocMark shopId={shopId} k={d.k} /><span><b>{d.name}</b>{off(d.k) && <span className="doc-off-tag">{offWhy}</span>}<span className={s.dWhere}>{d.where} <Src k={d.src} calc={`근거 ${d.f}`} /></span></span></li>
        ))}
      </ul>
      <p className={s.dCap}>사장님이 직접 준비하세요</p>
      <ul className={s.dList}>
        {own.map((d) => (
          <li key={d.k} className={off(d.k) ? "doc-off" : undefined} data-off={off(d.k) || undefined}><DocMark shopId={shopId} k={d.k} own /><span><b>{d.name}</b>{off(d.k) && <span className="doc-off-tag">{offWhy}</span>}<span className={s.dWhere}>{d.where} <Src k={d.src} calc={`근거 ${d.f}`} /></span></span></li>
        ))}
      </ul>
      <p className={s.dFoot}>강남구 등 일부 구는 사업자등록증 사본을 더 받아요 <Src k={[]} calc="근거 F-839 (강남구 도로점용허가 안내)" /></p>
      {!gwanak && <p className={s.dFoot}>구청마다 조금 다를 수 있어요 — {guName}에 확인하세요 · 120 다산콜</p>}
      <p className={s.dFoot}><b>제출은 사장님이 직접 해요</b> (대신 내지 않아요)</p>
    </div>
  );
}

/** ③ 맨 위 판정 배지 (T-201) */
function LandBadge({ land, front, base }: { land: LandVerdict; front: "road" | "private" | "unknown"; base: string }) {
  const head = land.verdict === "road" ? "도로점용 허가 필요해요" : land.verdict === "private" ? "도로점용 허가 필요 없어요" : "판정 못 했어요";
  return (
    <div className={`land-badge ${land.verdict}`} data-testid="land-badge" data-verdict={land.verdict}>
      <p className="lb-head">{head}{land.src.length > 0 && <> <Src k={land.src} calc="토지소유공간정보(지목·소유)·도시계획 도로 도형으로 판정 — 참고용, 최종 판단은 구청" /></>}</p>
      <p className="lb-why">{land.reason}</p>
      {land.verdict === "unknown" && (
        <p className="lb-pick">직접 고르기:{" "}
          <Link href={`${base}/apply?step=3&front=road`} scroll={false} className={front === "road" ? "on" : ""}>가게 앞이 길이에요</Link>{" "}
          <Link href={`${base}/apply?step=3&front=private`} scroll={false} className={front === "private" ? "on" : ""}>건물 땅이에요</Link>
        </p>
      )}
    </div>
  );
}

/** ③ 도로·땅 사용 허가 — 도로 카드 안에 web Step3Permit(별지24 초안·설계도면 PDF) */
function Step3({ shopId, front, gwanak, guName, base }: { shopId: string; front: "road" | "private" | "unknown"; gwanak: boolean; guName: string; base: string }) {
  return (
    <>
      {front === "road" && <p className={s.lead} data-testid="front-road">이 가게 앞은 <b>구청 땅(길)</b>이에요 → 위 카드(도로점용 허가)를 하세요.</p>}
      {front === "unknown" && <p className={s.lead}>가게 앞이 길이면 위 카드, 건물 땅이면 아래 카드를 하세요. 모르면 {guName}에 물어보세요.</p>}
      {front !== "private" && (
      <article className={`${s.card} ${front === "road" ? s.cardOn : ""}`} data-card="road">
        <h3 className={s.cTitle}><Icon name="table" /><PlainTerm plain="길에 테이블 놓는 구청 허가" legal="도로점용허가" /></h3>
        <dl className={s.dl}>
          <dt>서류</dt><dd>도로점용허가 신청서(별지 제24호) + ②에서 만든 도면 <Src k={["form24", "road_permit"]} calc="근거 F-816·835·836" /></dd>
          <dt>제출처</dt><dd>{gwanak ? <>관악구 도시관리과 가로정비팀 · 온라인 <a href={LINKS.gwanakRoadOnline} target="_blank" rel="noreferrer">road.gwanak.go.kr</a></> : <>{guName} 도로 담당 부서에 확인 · 120 다산콜</>}</dd>
          <dt>기한</dt><dd>{gwanak ? "신청하면 처리 5일 (특별시 도로 일반점용)" : `처리 기간은 ${guName}에 확인`} <Src k="road_permit" calc="근거 F-836" /></dd>
          <dt>비용</dt><dd>{gwanak ? "신청 수수료 1,000원 + 매년 점용료 (공시지가 × 면적 × 0.05)" : `${guName}에 확인`} <Src k="road_permit" calc="근거 F-816·323" /></dd>
        </dl>
        <Step3Permit shopId={shopId} roadOrPrivate={front} />
        <div className={s.acts}>
          <a className={o.btn} href={FORMS.road24.hwp} download><Icon name="doc" />빈 서식 (한글)</a>
          <a className={o.btn} href={FORMS.road24.pdf} download><Icon name="doc" />빈 서식 (PDF)</a>
          {gwanak ? <CallButton num={TEL.roadNamhyeon.num} label="도시관리과 전화" /> : <CallButton num="120" label="다산콜 전화" />}
        </div>
        <DoneCheck shopId={shopId} k="road" label="허가 받았어요" />
      </article>
      )}
      {front !== "road" && (
      <article className={s.card} data-card="private">
        <h3 className={s.cTitle}><Icon name="house" />건물 땅이면 — 땅 주인 허락 서류</h3>
        <dl className={s.dl}>
          <dt>서류</dt><dd>사용계약서 + 등기사항증명서 · 집합건물은 관리단 전용사용 확인서 <Src k={["gwanak_land", "checklist_form"]} calc="근거 F-214·822·900" /></dd>
          <dt>낼 때</dt><dd>④ 면적 변경신고 때 함께 내요</dd>
        </dl>
        <div className={s.acts}><a className={o.btn} href={FORMS.landContract.hwp} download><Icon name="doc" />사용계약서 견본 (관악구)</a></div>
      </article>
      )}
      <p className={s.note}>허가 없이 길에 테이블을 놓으면 2년 이하 징역 또는 2천만원 이하 벌금 <Src k="road_permit" calc="근거 F-815" /> · <Link href={`${base}/apply?step=2`} scroll={false}>② 도면으로 돌아가기</Link></p>
    </>
  );
}

/** ⑤ 지킬 것 */
function Step5({ shopId, al, timeHead }: { shopId: string; al: { alert: string; stop: string; est: boolean } | null; timeHead: string }) {
  const items: { icon: "fire" | "clock" | "no" | "doc" | "table" | "house"; t: React.ReactNode; f: string; src: string[] }[] = [
    { icon: "fire", t: "가게 밖에서는 굽거나 조리하지 않기 — 안에서 만든 음식만", f: "F-908", src: ["rule_annex17"] },
    { icon: "clock", t: al ? <>{korTime(al.stop)}부터 가게 밖 영업 금지{al.est ? " (구청 확인)" : ""} — 그 전에 바깥 자리 정리</> : <>바깥 영업 시각 — {timeHead}</>, f: "F-709", src: ["ordinance"] },
    { icon: "no", t: "촛불·난로·고정 구조물 두지 않기", f: "F-884·821", src: ["food_sanitation_rule"] },
    { icon: "doc", t: "실내+바깥 넓이가 100㎡ 이상이면 재난배상책임보험 가입", f: "F-907", src: [] },
    { icon: "table", t: "다니는 길 비우기 — 골목 4m · 보도 2.0m 남기기", f: "F-700·701", src: ["road_permit"] },
    { icon: "house", t: "밤 10시부터 스피커 끄기 — 소음 기준이 저녁 50 → 밤 45dB로 낮아져요(주거지역)", f: "F-840·605", src: ["noise_rule"] },
    { icon: "doc", t: "매년 점용료 내기 · 만료 전 허가 기간 연장(1,000원) · 넓이가 바뀌면 7일 안에 다시 신고", f: "F-325·323·321", src: ["road_permit", "form41"] },
  ];
  return (
    <>
      <ul className={s.keep} data-testid="keep-list">
        {items.map((x, i) => (
          <li key={i}><Icon name={x.icon} className={s.kIco} /><span>{x.t} <Src k={x.src} calc={`근거 ${x.f}`} /></span></li>
        ))}
      </ul>
      <p className={s.note}><b>어기면</b> — {PENALTY.text.split(" · 허가 면적 초과")[0]} <Src k={["road_permit", "form41"]} calc={`근거 ${PENALTY.f}`} /></p>
      <div className={s.end}>
        {al ? <AlarmOn shopId={shopId} label={`${korTime(al.alert)} 알림 켜기`} /> : <p className={s.lead}>이 자리는 조례상 바깥 영업 금지 시각이 없어서 알림이 없어요.</p>}
      </div>
    </>
  );
}
