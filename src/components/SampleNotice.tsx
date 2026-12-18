// 예시 가게 안내 카드 (T-174) — 지도 확인서·가게 화면 공통
import { SAMPLE_BY_ID, SAMPLE_NOTE } from "@/lib/samples";

export default function SampleNotice({ shopId }: { shopId: string }) {
  const s = SAMPLE_BY_ID.get(shopId);
  if (!s) return null;
  return (
    <div className="sample-note" role="note" data-testid="sample-note">
      <p className="sample-tag"><span className={`mk shape sample${s.status === "filed" ? " sq filed" : " intent"}`} /> 시연용 예시 가게</p>
      <p>{s.status === "filed" ? `예시로 「신고 완료」(바깥 ${s.outdoorArea}㎡)를 붙여 둔 가게예요.` : "예시로 「야장 해요 · 신고 전」을 붙여 둔 가게예요."}</p>
      <p>{SAMPLE_NOTE}</p>
    </div>
  );
}
