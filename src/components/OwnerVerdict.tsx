// 사장님 첫 화면 (T159 §7-3) — 지도 확인서·/shop/[id] 공통: 단계(1 확인) · 결론 한 줄 · 신호등 3~4줄.
// 시연 3곳은 사전 점검표(checklist.json) 값을 생활어로 옮긴 줄, 그 밖의 가게는 조례 시간 + 바깥 조리만.
import { checkRows, type Mark } from "./Checklist";
import OrdinButton from "./OrdinButton";
import { OwnerHero, PlainTerm, Signal, Signals, StepBar } from "./owner";

export type TimeKind = "limit23" | "limit22" | "free" | "disc" | "plan" | "none" | "other";

export function ownerAnswer(kind: TimeKind) {
  if (kind === "limit23") return { tone: "no" as const, node: <>사장님 가게, <em>밤 11시~아침 7시</em>엔 가게 밖 영업이 안 돼요</> };
  if (kind === "limit22") return { tone: "no" as const, node: <>사장님 가게, <em>밤 10시~아침 6시</em>엔 가게 밖 영업이 안 돼요</> };
  if (kind === "free") return { tone: "ok" as const, node: <>사장님 가게 자리는 가게 밖 영업 <em>시간 제한이 없어요</em></> };
  if (kind === "disc") return { tone: "no" as const, node: <>평소엔 시간 제한이 없지만 <em>민원이 많으면 구청이 제한</em>할 수 있어요</> };
  if (kind === "plan") return { tone: "no" as const, node: <>지금은 시간 제한이 없어요 · <em>구 조례가 만들어지는 중</em>이에요</> };
  if (kind === "none") return { tone: "ok" as const, node: <>이 구는 가게 밖 영업 <em>시간을 정한 조례가 없어요</em></> };
  return { tone: "no" as const, node: <>가게 밖 영업 시간은 <em>구청에 물어보세요</em></> };
}

/** 점검표 줄 → 생활어 신호등. 반환 = 보여 줄 순서대로 */
export function ownerSignals(id: string, kind: TimeKind): React.ReactNode[] {
  const mark: Mark = kind === "limit23" || kind === "limit22" ? "x" : kind === "free" ? "ok" : "ask";
  const { rows, real } = checkRows(id, { mark, text: "" });
  const out: React.ReactNode[] = [];
  const has = (code: string, m?: Mark) => rows.find((r) => r.code === code && (!m || r.mark === m));
  if (has("C3", "x")) out.push(
    <Signal key="cook" level="no" then="가게 안에서 만들어 내가세요">가게 밖에서는 음식을 굽거나 조리할 수 없어요</Signal>);
  if (!real) {
    out.push(<Signal key="road" level="ask">길에 테이블을 놓으려면 <PlainTerm plain="허가" legal="도로점용허가 (도로법 제61조)" />가 필요할 수 있어요</Signal>);
    return out;
  }
  if (has("B8", "warn")) out.push(
    <Signal key="road" level="ask">가게 앞은 구청 땅(길)이에요. 테이블을 놓으려면 <PlainTerm plain="허가" legal="도로점용허가 (도로법 제61조)" />가 필요해요</Signal>);
  const c5 = has("C5", "warn");
  if (c5) {
    const m = c5.text.match(/→ 골목 4m를 남기면 ([0-9.]+)m/);
    const left = m ? Number(m[1]) : null;
    out.push(left != null && left < 0.5
      ? <Signal key="width" level="ask">가게 앞 길에 테이블 둘 자리가 <b>거의 없어요</b> (남는 폭 {left}m)</Signal>
      : <Signal key="width" level="ask">사람·차 다닐 4m를 비우면 가게 앞에 <b>{left}m</b>가 남아요. 줄자로 재 보세요</Signal>);
  }
  if (has("B7", "warn")) out.push(
    <Signal key="front" level="ask">건물 앞 빈터를 써도 되는지 <PlainTerm plain="확인" legal="지구단위계획 전면공지 여부" />가 필요해요</Signal>);
  if (kind === "free") out.push(<Signal key="time" level="ok">밤 시간 때문에 막히는 건 없어요</Signal>);
  return out;
}

export default function OwnerVerdict({ id, kind, max = 4, steps = false, gu }: { id: string; kind: TimeKind; max?: number; steps?: boolean; gu?: string }) {
  const a = ownerAnswer(kind);
  const sig = ownerSignals(id, kind);
  return (
    <>
      {steps && <StepBar now={1} />}
      <OwnerHero q="우리 가게, 밤에 가게 밖에서 장사해도 되나요?" tone={a.tone}>{a.node}{gu !== undefined && <OrdinButton gu={gu} />}</OwnerHero>
      <Signals>{sig.slice(0, max)}</Signals>
    </>
  );
}
