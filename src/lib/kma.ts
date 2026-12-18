// 기상청 단기예보 (공공데이터포털 VilageFcstInfoService_2.0 getVilageFcst) — 오늘 밤 18~24시, 가게 위경도 → 격자(LCC).
// 서버에서만 부른다(키 KMA_SERVICE_KEY = Encoding 키, 클라이언트로 보내지 않음). 30분 캐시, 실패하면 null.
//
// 바깥 영업 날씨 판단 기준 (코드 그대로 화면에 적는다):
//   권하지 않음 — 18~24시 중 비·눈 예보(PTY≠0) 또는 강수확률 60% 이상 또는 기온 0℃ 미만 또는 바람 9m/s 이상
//   보통       — 강수확률 30~59% 또는 기온 0~9℃ 또는 바람 5~8m/s
//   좋음       — 그 밖
export const WEATHER_RULE = "비·눈 예보·강수확률 60%↑·0℃ 미만·바람 9m/s↑ = 권하지 않음 / 강수확률 30%↑·10℃ 미만·바람 5m/s↑ = 보통 / 그 밖 = 좋음 (18~24시 중 가장 나쁜 시각 기준)";

/** 위경도 → 기상청 격자 (기상청 동네예보 LCC 공식) */
export function toGrid(lat: number, lon: number): { nx: number; ny: number } {
  const RE = 6371.00877, GRID = 5.0, SLAT1 = 30.0, SLAT2 = 60.0, OLON = 126.0, OLAT = 38.0, XO = 43, YO = 136;
  const D = Math.PI / 180;
  const re = RE / GRID, s1 = SLAT1 * D, s2 = SLAT2 * D, olon = OLON * D, olat = OLAT * D;
  let sn = Math.tan(Math.PI * 0.25 + s2 * 0.5) / Math.tan(Math.PI * 0.25 + s1 * 0.5);
  sn = Math.log(Math.cos(s1) / Math.cos(s2)) / Math.log(sn);
  let sf = Math.tan(Math.PI * 0.25 + s1 * 0.5);
  sf = (Math.pow(sf, sn) * Math.cos(s1)) / sn;
  let ro = Math.tan(Math.PI * 0.25 + olat * 0.5);
  ro = (re * sf) / Math.pow(ro, sn);
  let ra = Math.tan(Math.PI * 0.25 + lat * D * 0.5);
  ra = (re * sf) / Math.pow(ra, sn);
  let th = lon * D - olon;
  if (th > Math.PI) th -= 2 * Math.PI;
  if (th < -Math.PI) th += 2 * Math.PI;
  th *= sn;
  return { nx: Math.floor(ra * Math.sin(th) + XO + 0.5), ny: Math.floor(ro - ra * Math.cos(th) + YO + 0.5) };
}

/** 가장 최근 발표 시각 (02·05·08·11·14·17·20·23시, 발표 10분 뒤부터 조회) — KST */
export function baseOf(now = new Date()): { date: string; time: string } {
  const k = new Date(now.getTime() + 9 * 3600e3 - 10 * 60e3);
  let h = k.getUTCHours();
  const slots = [2, 5, 8, 11, 14, 17, 20, 23];
  let b = [...slots].reverse().find((x) => x <= h);
  if (b === undefined) { k.setUTCDate(k.getUTCDate() - 1); b = 23; }
  h = b;
  const ymd = k.toISOString().slice(0, 10).replace(/-/g, "");
  return { date: ymd, time: `${String(h).padStart(2, "0")}00` };
}

export type NightRow = { t: string; tmp: number | null; pty: number; pop: number | null; wsd: number | null; pcp: string };
export type Night = { date: string; base: string; issued: string; nx: number; ny: number; rows: NightRow[]; line: NightRow[]; ahead: { h: number; pop: number | null }[]; level: "좋음" | "보통" | "권하지 않음"; reason: string };

const PTY: Record<number, string> = { 1: "비", 2: "비·눈", 3: "눈", 4: "소나기" };

export function judge(rows: NightRow[]): { level: Night["level"]; reason: string } {
  const rain = rows.find((r) => r.pty !== 0);
  const minT = Math.min(...rows.map((r) => r.tmp ?? 99));
  const maxPop = Math.max(...rows.map((r) => r.pop ?? 0));
  const maxW = Math.max(...rows.map((r) => r.wsd ?? 0));
  if (rain) return { level: "권하지 않음", reason: `${rain.t}시 ${PTY[rain.pty] ?? "비"} 예보` };
  if (maxPop >= 60) return { level: "권하지 않음", reason: `강수확률 최고 ${maxPop}%` };
  if (minT < 0) return { level: "권하지 않음", reason: `밤 최저 ${minT}℃ · 영하` };
  if (maxW >= 9) return { level: "권하지 않음", reason: `바람 최고 ${maxW}m/s` };
  if (maxPop >= 30) return { level: "보통", reason: `강수확률 최고 ${maxPop}%` };
  if (minT < 10) return { level: "보통", reason: `밤 최저 ${minT}℃ · 쌀쌀해요` };
  if (maxW >= 5) return { level: "보통", reason: `바람 최고 ${maxW}m/s` };
  return { level: "좋음", reason: `비 예보 없음 · 밤 최저 ${minT}℃` };
}

/** 한 시각이 바깥 영업에 괜찮은지 — 판단 기준 중 「권하지 않음」 조건이 하나도 없으면 true (타임라인 권장 띠) */
export const hourOk = (r: NightRow) => r.pty === 0 && (r.pop ?? 0) < 60 && (r.tmp ?? 99) >= 0 && (r.wsd ?? 0) < 9;

/** 오늘(KST) 밤 18~24시 예보 (rows = 판단용 18~23시, line = 타임라인용 17~24시). 키 없음·실패·자료 없음 = null */
export async function tonightWeather(lat: number, lon: number, now = new Date()): Promise<Night | null> {
  const key = process.env.KMA_SERVICE_KEY;
  if (!key) return null;
  const { nx, ny } = toGrid(lat, lon);
  const b = baseOf(now);
  const today = new Date(now.getTime() + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
  const url = `https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst?serviceKey=${key}&pageNo=1&numOfRows=1000&dataType=JSON&base_date=${b.date}&base_time=${b.time}&nx=${nx}&ny=${ny}`;
  try {
    const res = await fetch(url, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(5000) });
    const j = await res.json();
    const items: { category: string; fcstDate: string; fcstTime: string; fcstValue: string }[] = j?.response?.body?.items?.item ?? [];
    const rows: NightRow[] = [];
    const next = new Date(now.getTime() + 33 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
    for (const h of ["17", "18", "19", "20", "21", "22", "23", "24"]) {
      const at = items.filter((x) => (h === "24" ? x.fcstDate === next && x.fcstTime === "0000" : x.fcstDate === today && x.fcstTime === `${h}00`));
      if (!at.length) continue;
      const v = (c: string) => at.find((x) => x.category === c)?.fcstValue;
      const n = (c: string) => { const x = Number(v(c)); return Number.isFinite(x) ? x : null; };
      rows.push({ t: h, tmp: n("TMP"), pty: n("PTY") ?? 0, pop: n("POP"), wsd: n("WSD"), pcp: v("PCP") ?? "" });
    }
    // 지금부터 12시간 강수확률 (h = 오늘 0시 기준 시, 다음날은 24+)
    const ahead: { h: number; pop: number | null }[] = [];
    const nowH = new Date(now.getTime() + 9 * 3600e3).getUTCHours();
    for (let h = nowH; h <= nowH + 12; h++) {
      const d = h >= 24 ? next : today;
      const it = items.find((x) => x.category === "POP" && x.fcstDate === d && x.fcstTime === `${String(h % 24).padStart(2, "0")}00`);
      if (it) { const x = Number(it.fcstValue); ahead.push({ h, pop: Number.isFinite(x) ? x : null }); }
    }
    const judged = rows.filter((r) => r.t >= "18" && r.t <= "23");
    if (!judged.length) return null;
    return { date: today, base: `${b.date.slice(4, 6)}-${b.date.slice(6)} ${b.time.slice(0, 2)}:00 발표`, issued: `${b.date.slice(0, 4)}-${b.date.slice(4, 6)}-${b.date.slice(6)} ${b.time.slice(0, 2)}:00`, nx, ny, rows: judged, line: rows, ahead, ...judge(judged) };
  } catch {
    return null;
  }
}
