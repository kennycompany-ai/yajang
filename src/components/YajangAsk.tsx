// 「야장 해요」 체크 (5.4판 §2) — 버튼 1개 「야장 해요 → 내 보고서」를 누르면 신고 함/안 함을 한 번 더 묻는다(JS 없이 <details>).
// form POST /api/checkin (kind = yes_filed | yes_unfiled | no). 저장·이동은 app 의 /api/checkin.
export default function YajangAsk({ shopId, compact = false }: { shopId: string; compact?: boolean }) {
  return (
    <details className={`yj-ask${compact ? " compact" : ""}`} data-testid="yajang-step">
      <summary className="btn go yj-main">야장 해요 → 내 보고서</summary>
      <form action="/api/checkin" method="post" className="yj-form" data-testid="yajang-ask">
        <input type="hidden" name="shopId" value={shopId} />
        <p className="yj-q">바깥 자리 신고를 하셨나요?</p>
        <button className="btn go" name="kind" value="yes_filed" type="submit">야장 해요 · 바깥 신고 했어요</button>
        <button className="btn go2" name="kind" value="yes_unfiled" type="submit">야장 해요 · 아직 안 했어요</button>
        <button className="btn yj-no" name="kind" value="no" type="submit">야장 안 해요</button>
      </form>
    </details>
  );
}
