// ② 도면 그리기 (T-199) — 5단계 틀(/shop/{id}/apply?step=2)에 꽂는 본문. 단계 제목·이전/다음 버튼은 틀이 그린다.
// 가게 앞 도로는 서버에서 계산(도로 자료는 서버에만)하고, 그림·입력은 Step2Client 가 브라우저에서 바로 다시 그린다.
import { frontCheck, frontOf, KEEP, planGeo, toUV, type Pt } from "@/lib/roadfront";
import { getShopAny, shops } from "@/lib/shops";
import Step2Client, { type RoadData } from "./Step2Client";

export default async function Step2Plan({ shopId }: { shopId: string }) {
  const s = await getShopAny(shopId);
  if (!s) return null;
  const f = frontOf(s.lon, s.lat);
  const chk = frontCheck(f);
  let road: RoadData | null = null;
  if (f && chk.ok) {
    const uv = (p: Pt): Pt => toUV(f, p).map((x) => Math.round(x * 100) / 100) as Pt;
    road = { W: Math.round(f.width.med * 10) / 10, keep: KEEP, rings: f.roads.map((r) => r.map(uv)), front: f.front.map((l) => l.map(uv)), hydrants: f.hydrants.map(uv) };
  }
  // 실제 필지 모양(남현동) — T-213
  const geo = s.pilot ? planGeo(s.lon, s.lat, s.land?.geo, shops.filter((o) => o.id !== s.id).map((o) => ({ lon: o.lon, lat: o.lat, geo: o.land?.geo }))) : null;
  return <Step2Client shopId={s.id} road={road} why={chk.ok ? null : chk.why} name={s.name} addr={s.addr} geo={geo} lon={s.lon} lat={s.lat} />;
}
