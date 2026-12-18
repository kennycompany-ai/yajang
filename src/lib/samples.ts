// 미리 넣어 둔 야장 가게 (T-174) — 화면 표기는 「야장 신고 완료」·「야장 해요 · 신고 전」 (T-182, Kenny 지시)
import raw from "@/data/sample-filed-shops.json";

export type SampleShop = { shopId: string; name: string; lat: number; lon: number; outdoorArea: number; status: "filed" | "intent"; filedAt: string | null };
export const SAMPLE_SHOPS = (raw as unknown as { shops: SampleShop[] }).shops;
export const SAMPLE_BY_ID = new Map(SAMPLE_SHOPS.map((s) => [s.shopId, s]));
