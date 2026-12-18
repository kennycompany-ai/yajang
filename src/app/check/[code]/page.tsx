// 공무원 — 문서확인번호 풀이 결과: 사장님 신청 내용 + 점검표 칸마다 근거 (T-159 §8 A안, 서버 저장 없음)
// ❌·⚠ 먼저 → ⬜ 담당자 확인 필요 → ✔ (접힘). 근거 = 데이터명 · 조회한 값 · 기준일 · 원문 링크.
import type { Metadata } from "next";
import Link from "next/link";
import { checkRows, type Mark, type Row } from "@/components/Checklist";
import { decodeDoc, normalize, pretty } from "@/lib/doccode";
import { data, getShopAny, verdictAny } from "@/lib/shops";
import { SOURCES } from "@/lib/sources";
import CheckForm from "../CheckForm";
import s from "../check.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "서류 확인 — 야장 길잡이", robots: { index: false } };

const MARK: Record<Mark, { icon: string; word: string }> = {
  x: { icon: "❌", word: "불가 사유 발견" },
  warn: { icon: "⚠", word: "주의 — 실측·확인 필요" },
  ask: { icon: "⬜", word: "담당자 확인 필요" },
  ok: { icon: "✔", word: "이 항목에서 걸리는 점 없음" },
};
const pyeong = (m2: number) => Math.round(m2 / 3.3058);

function Basis({ r, gwanak }: { r: Row; gwanak: boolean }) {
  return (
    <ul className={s.basis}>
      {r.src.map((k) => {
        const src = SOURCES.find((x) => x.id === k);
        if (!src) return null;
        const url = k === "ordinance" && gwanak ? data.ordin.url : src.url;
        return (
          <li key={k}>
            <b>{src.name}</b> · {src.org} · 기준 {src.at}
            {url && <> · <a href={url} target="_blank" rel="noreferrer">원문</a></>}
          </li>
        );
      })}
    </ul>
  );
}

function RowItem({ r, gwanak }: { r: Row; gwanak: boolean }) {
  return (
    <li className={s.item} data-mark={r.mark}>
      <div className={s.itemHead}>
        <span className={s.mk} aria-label={MARK[r.mark].word}>{MARK[r.mark].icon}</span>
        <b>{r.item}</b>
        <span className={s.code}>{r.code}</span>
      </div>
      <p className={s.val}>{r.text}</p>
      <Basis r={r} gwanak={gwanak} />
    </li>
  );
}

export default async function CheckCodePage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const input = decodeURIComponent(raw);
  const d = decodeDoc(input);

  if (!d.ok) {
    return (
      <main className="wrap">
        <h1 className={s.h1}>서류 확인</h1>
        <div className={s.err} role="alert" data-testid="check-error">
          <b>이 번호로는 서류를 찾을 수 없어요.</b>
          <p>{d.reason}</p>
          <p className={s.muted}>넣은 값: <code>{input}</code></p>
        </div>
        <CheckForm value={input} />
      </main>
    );
  }

  const shop = await getShopAny(d.shopId);
  const name = shop?.name;
  const addr = shop?.addr;
  if (!shop || !name) {
    return (
      <main className="wrap">
        <h1 className={s.h1}>서류 확인</h1>
        <div className={s.err} role="alert" data-testid="check-error">
          <b>번호는 맞지만, 담긴 가게 번호({d.shopId})를 지금 인허가 자료에서 찾지 못했어요.</b>
          <p>폐업·정보 변경이 있었을 수 있습니다. 담당자 확인이 필요합니다.</p>
        </div>
        <CheckForm value={input} />
      </main>
    );
  }

  const gwanak = shop.gu === "관악구";
  // 조례상 바깥 영업 시간 — 남현동은 기존 판정, 서울 다른 가게는 구별 조례(verdictAny). 금지 시각이 있으면 ❌, 없으면 ✔, 모르면 ⬜
  const vd = verdictAny(shop);
  const time: { mark: Mark; text: string } =
    shop.st === "free" ? { mark: "ok", text: vd.head }
      : shop.st === "limit23" || shop.st === "limit22" || shop.st === "limit23est" ? { mark: "x", text: vd.head }
        : { mark: "ask", text: vd.head || "조례상 시간 — 구청 확인 필요" };
  const { rows, real } = checkRows(d.shopId, time);
  const first = rows.filter((r) => r.mark === "x" || r.mark === "warn").sort((a, b) => (a.mark === b.mark ? 0 : a.mark === "x" ? -1 : 1));
  const ask = rows.filter((r) => r.mark === "ask");
  const ok = rows.filter((r) => r.mark === "ok");
  const base = `/shop/${encodeURIComponent(d.shopId)}`;
  const code = pretty(normalize(input));

  return (
    <main className="wrap">
      <h1 className={s.h1}>서류 확인</h1>
      <p className={s.okLine} data-testid="check-ok">이 번호에 담긴 가게·면적으로 공공데이터 근거를 보여 줍니다 · <code>{code}</code></p>

      <section className={s.app} aria-label="사장님 신청 내용" data-testid="check-app">
        <h2 className={s.h2}>사장님 신청 내용</h2>
        <dl className={s.dl}>
          <div><dt>가게</dt><dd>{name}</dd></div>
          <div><dt>주소</dt><dd>{addr}</dd></div>
          <div><dt>바깥 면적</dt><dd data-k="area">{d.area > 0 ? `${d.area}㎡ · 약 ${pyeong(d.area)}평` : "적지 않음"}</dd></div>
          <div><dt>발급일</dt><dd data-k="issued">{d.issued}</dd></div>
          <div><dt>인허가 관리번호</dt><dd>{d.shopId}</dd></div>
        </dl>
        <p className={s.muted}>
          <Link href={`${base}/draft${d.area > 0 ? `?out=${d.area}` : ""}`}>신청서 초안 보기</Link> · <Link href={`${base}/plan`}>참고 도면 보기</Link> · <Link href={`/gu?shop=${encodeURIComponent(d.shopId)}`}>판정 지도에서 보기</Link> · <Link href={`${base}/live`} data-testid="radar-link">골목 레이더</Link>
        </p>
      </section>

      <section aria-label="먼저 볼 것" data-testid="check-first">
        <h2 className={s.h2}>먼저 볼 것 — 불가 사유·주의 {first.length}칸</h2>
        {first.length ? <ul className={s.list}>{first.map((r, i) => <RowItem key={i} r={r} gwanak={gwanak} />)}</ul> : <p>걸리는 칸이 없습니다.</p>}
      </section>

      <section aria-label="담당자 확인 필요" data-testid="check-ask">
        <h2 className={s.h2}>담당자 확인 필요 — {ask.length}칸</h2>
        <p className={s.muted}>공공데이터로 판정할 수 없어 서류·현장으로 확인할 칸입니다.</p>
        <ul className={s.list}>{ask.map((r, i) => <RowItem key={i} r={r} gwanak={gwanak} />)}</ul>
      </section>

      {ok.length > 0 && (
        <details className={s.more}>
          <summary>걸리는 점 없는 칸 {ok.length}개</summary>
          <ul className={s.list}>{ok.map((r, i) => <RowItem key={i} r={r} gwanak={gwanak} />)}</ul>
        </details>
      )}

      {!real && <p className={s.muted}>이 가게는 시연용 상세 점검(3곳) 밖이라 조례 시간·공통 칸만 보여 줍니다.</p>}
      <p className={s.note}>발급 뒤 공공데이터가 바뀌었으면 지금 값을 보여 줍니다(원본 고정은 다음 단계). 사전 점검 참고용이며 최종 판단은 구청이 합니다.</p>

      <CheckForm />
    </main>
  );
}
