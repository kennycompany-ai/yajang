import { tonightWeather } from "./kma";
// 골목 레이더(실시간) 데이터 — 서버 전용. 지금 인파·활기(citydata, 5분 캐시) + 지금 날씨(기상청 초단기실황, 10분 캐시).
// 키는 서버에서만 쓴다(KMA_SERVICE_KEY · SEOUL_OPENAPI_KEY). 실패한 칸은 null.
import { crowdOf, type Crowd } from "@/lib/crowd";
import { toGrid } from "@/lib/kma";

export type NowWx = { t1h: number | null; rn1: string; pty: number; wsd: number | null; reh: number | null; at: string };
export type NightPop = { t: number; pop: number | null };
export type Live = { at: string; crowd: Crowd | null; wx: NowWx | null; night: { issued: string; line: NightPop[]; ahead: NightPop[] } | null };

/** 초단기실황 발표 시각 — 매시 정각 자료가 40분 뒤에 나온다(여유 5분). KST */
export function ncstBase(now = new Date()): { date: string; time: string } {
  const k = new Date(now.getTime() + 9 * 3600e3 - 45 * 60e3);
  return { date: k.toISOString().slice(0, 10).replace(/-/g, ""), time: `${String(k.getUTCHours()).padStart(2, "0")}00` };
}

/** 지금 날씨 (기상청 getUltraSrtNcst — 기온 T1H · 1시간 강수량 RN1 · 강수형태 PTY · 풍속 WSD · 습도 REH) */
export async function nowWeather(lat: number, lon: number, now = new Date()): Promise<NowWx | null> {
  const key = process.env.KMA_SERVICE_KEY;
  if (!key) return null;
  const { nx, ny } = toGrid(lat, lon);
  const b = ncstBase(now);
  const url = `https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getUltraSrtNcst?serviceKey=${key}&pageNo=1&numOfRows=20&dataType=JSON&base_date=${b.date}&base_time=${b.time}&nx=${nx}&ny=${ny}`;
  try {
    const res = await fetch(url, { next: { revalidate: 600 }, signal: AbortSignal.timeout(5000) });
    const j = await res.json();
    const items: { category: string; obsrValue: string }[] = j?.response?.body?.items?.item ?? [];
    if (!items.length) return null;
    const v = (c: string) => items.find((x) => x.category === c)?.obsrValue;
    const n = (c: string) => { const x = Number(v(c)); return v(c) != null && Number.isFinite(x) ? x : null; };
    return { t1h: n("T1H"), rn1: v("RN1") ?? "0", pty: n("PTY") ?? 0, wsd: n("WSD"), reh: n("REH"), at: `${b.time.slice(0, 2)}:00 관측` };
  } catch {
    return null;
  }
}

export async function liveOf(lat: number, lon: number): Promise<Live> {
  const [crowd, wx, nt] = await Promise.all([crowdOf(lat, lon), nowWeather(lat, lon), tonightWeather(lat, lon).catch(() => null)]);
  const night = nt ? { issued: nt.issued, line: nt.line.map((r) => ({ t: Number(r.t), pop: r.pop ?? null })), ahead: nt.ahead.map((r) => ({ t: r.h, pop: r.pop })) } : null;
  return { at: new Date().toISOString(), crowd, wx, night };
}
