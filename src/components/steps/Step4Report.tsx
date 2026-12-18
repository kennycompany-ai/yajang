// ④ 영업장 면적 변경신고 (T-199) — 5단계 틀(/shop/{id}/apply?step=4)에 꽂는 본문. 단계 제목·이전/다음 버튼은 틀이 그린다.
import { getShopAny } from "@/lib/shops";
import Step4Client from "./Step4Client";

export default async function Step4Report({ shopId }: { shopId: string }) {
  const s = await getShopAny(shopId);
  if (!s) return null;
  const fa = s.site_area ? Number(String(s.site_area).replace(/[^0-9.]/g, "")) || null : s.scl ? Number(s.scl) || null : null;
  const onRoad = !!s.land?.roads?.length || !s.pilot; // 남현동은 맞닿은 도로 필지로, 그 밖은 도로 위로 가정
  return <Step4Client shopId={s.id} name={s.name} addr={s.addr} gu={s.gu} kind={s.kind} fa={fa} onRoad={onRoad} lon={s.lon} lat={s.lat} />;
}
