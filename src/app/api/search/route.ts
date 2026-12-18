// 서울 전체 일반·휴게음식점 이름·주소 검색 — 색인은 data-pipeline/build_seoul_shops.py 가 basemap/ 에 만든다(gitignore).
import { readFile } from "node:fs/promises";
import path from "node:path";
import { HIDDEN_SET } from "@/lib/hidden-shops";

type Row = [string, string, string, number, number, string, string]; // id, 이름, 주소, lon, lat, 판정, 종류(일/휴)
let idx: Row[] | null = null;
async function load() {
  if (!idx) idx = JSON.parse(await readFile(path.join(process.cwd(), "basemap", "shops-index.json"), "utf-8")) as Row[];
  return idx;
}

export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").replace(/\s+/g, "").toLowerCase();
  if (q.length < 1) return Response.json([]);
  try {
    const rows = await load();
    const hit: Row[] = [];
    for (const r of rows) {
      if (!HIDDEN_SET.has(r[0]) && (r[1] + r[2]).replace(/\s+/g, "").toLowerCase().includes(q)) { hit.push(r); if (hit.length >= 20) break; }
    }
    return Response.json(hit.map(([id, n, a, lon, lat, st, k]) => ({ id, n, a, lon, lat, st, k })));
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 503 });
  }
}
