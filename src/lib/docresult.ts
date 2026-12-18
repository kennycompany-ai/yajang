// 문서확인번호 풀이 결과 — /gu 패널 안 서류 확인(T-216)용. /check/[code] 페이지와 같은 판정 함수(checkRows·verdictAny)를 쓴다.
import { checkRows, type Mark, type Row } from "@/components/Checklist";
import { decodeDoc, normalize, pretty } from "@/lib/doccode";
import { data, getShopAny, verdictAny } from "@/lib/shops";
import { SOURCES } from "@/lib/sources";

export type DocBasis = { name: string; org: string; at: string; url?: string };
export type DocRow = { item: string; code: string; mark: Mark; text: string; basis: DocBasis[] };
export type DocResult =
  | { ok: false; reason: string }
  | { ok: true; code: string; shopId: string; name: string; addr: string; area: number; issued: string; nx: number; nw: number; first: DocRow[]; ask: DocRow[]; okN: number; real: boolean };

export async function docResult(input: string): Promise<DocResult> {
  const d = decodeDoc(input);
  if (!d.ok) return { ok: false, reason: "이 번호로 된 서류를 찾지 못했어요. 「YJ-」로 시작하는 문서확인번호(영문·숫자 16자리)를 다시 확인해 주세요." };
  const shop = await getShopAny(d.shopId);
  if (!shop || !shop.name) return { ok: false, reason: "번호를 찾을 수 없어요. 폐업·정보 변경이 있었을 수 있어요." };
  const gwanak = shop.gu === "관악구";
  const vd = verdictAny(shop);
  const time: { mark: Mark; text: string } =
    shop.st === "free" ? { mark: "ok", text: vd.head }
      : shop.st === "limit23" || shop.st === "limit22" || shop.st === "limit23est" ? { mark: "x", text: vd.head }
        : { mark: "ask", text: vd.head || "조례상 시간 — 구청 확인 필요" };
  const { rows, real } = checkRows(d.shopId, time);
  const conv = (r: Row): DocRow => ({
    item: r.item, code: r.code, mark: r.mark, text: r.text,
    basis: r.src.flatMap((k) => {
      const src = SOURCES.find((x) => x.id === k);
      if (!src) return [];
      const url = k === "ordinance" && gwanak ? data.ordin.url : src.url;
      return [{ name: src.name, org: src.org, at: src.at.replace(/\s*\(F-[^)]*\)/g, ""), url: url || undefined }];
    }),
  });
  const first = rows.filter((r) => r.mark === "x" || r.mark === "warn").sort((a, b) => (a.mark === b.mark ? 0 : a.mark === "x" ? -1 : 1));
  return {
    ok: true, code: pretty(normalize(input)), shopId: d.shopId, name: shop.name, addr: shop.addr ?? "", area: d.area, issued: d.issued,
    nx: rows.filter((r) => r.mark === "x").length, nw: rows.filter((r) => r.mark === "warn").length,
    first: first.map(conv), ask: rows.filter((r) => r.mark === "ask").map(conv), okN: rows.filter((r) => r.mark === "ok").length, real,
  };
}
