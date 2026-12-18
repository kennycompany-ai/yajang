// 서울 전체 가게 색인(basemap/shops-index.json, data-pipeline/build_seoul_shops.py 산출) — id 로 한 곳 찾기
import { readFile } from "node:fs/promises";
import path from "node:path";

export type IndexRow = [string, string, string, number, number, string, string]; // id, 이름, 주소, lon, lat, 판정, 종류(일/휴)
export type IndexShop = { id: string; name: string; addr: string; gu: string; kind: string };

let byId: Map<string, IndexRow> | null = null;

async function load() {
  if (!byId) {
    const rows = JSON.parse(await readFile(path.join(process.cwd(), "basemap", "shops-index.json"), "utf-8")) as IndexRow[];
    byId = new Map(rows.map((r) => [r[0], r]));
  }
  return byId;
}

const KIND: Record<string, string> = { 일: "일반음식점", 휴: "휴게음식점" };

/** 색인 주소는 「관악구 남현1길 17」 꼴 — 앞에 서울특별시를 붙이고 구 이름을 뗀다 */
export function toShop(r: IndexRow): IndexShop {
  const addr = r[2].startsWith("서울") ? r[2] : `서울특별시 ${r[2]}`;
  const gu = (addr.match(/(\S+구)\s/) ?? [])[1] ?? "";
  return { id: r[0], name: r[1], addr, gu, kind: KIND[r[6]] ?? r[6] };
}

export async function findShop(id: string): Promise<IndexShop | null> {
  const r = (await load()).get(id);
  return r ? toShop(r) : null;
}
