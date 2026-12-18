// 시연용 예시 가게 (T-174) — 실제 신고 기록이 아니다. 화면·집계에 반드시 「시연용 예시」로 표시한다.
import raw from "@/data/sample-filed-shops.json";

export type SampleShop = { shopId: string; name: string; lat: number; lon: number; outdoorArea: number; status: "filed" | "intent"; filedAt: string | null };
export const SAMPLE_SHOPS = (raw as unknown as { shops: SampleShop[] }).shops;
export const SAMPLE_BY_ID = new Map(SAMPLE_SHOPS.map((s) => [s.shopId, s]));
export const SAMPLE_NOTE = "시연용 예시 — 실제 신고 기록이 아니에요. 내 가게로 해 보려면 「예」 표시가 없는 가게를 고르세요.";
