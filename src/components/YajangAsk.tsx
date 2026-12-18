// 「야장 해요」 체크 (5.4판 §2 연결 장치) — 버튼 3개, form POST /api/checkin (kind = yes_filed | yes_unfiled | no).
// 저장·이동은 app 의 /api/checkin 이 맡는다 (yes_* → /shop/{id}/report, no → /shop/{id}?done=no).
export default function YajangAsk({ shopId, compact = false }: { shopId: string; compact?: boolean }) {
  return (
    <form action="/api/checkin" method="post" className={`yj-ask${compact ? " compact" : ""}`} data-testid="yajang-ask">
      <input type="hidden" name="shopId" value={shopId} />
      <button className="btn go" name="kind" value="yes_filed" type="submit">야장 해요 · 바깥 신고 했어요</button>
      <button className="btn go2" name="kind" value="yes_unfiled" type="submit">야장 해요 · 아직 안 했어요</button>
      <button className="btn" name="kind" value="no" type="submit">야장 안 해요</button>
    </form>
  );
}
