// 운영 설정 — DB 대신 서버 파일 하나(JSON). 바탕지도 기본값 같은 가벼운 값만 둔다.
// 위치: SETTINGS_FILE (기본 var/settings.json, git 제외). 운영 컨테이너는 이 폴더를 볼륨으로 둔다.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export const BASEMAPS = {
  vworld: { label: "브이월드 일반지도", note: "국토교통부 브이월드 배경지도 (실시간 연동)" },
  satellite: { label: "브이월드 항공사진", note: "항공사진 + 도로·지명 글자" },
  own: { label: "자체 공공데이터 지도", note: "공공 SHP 로 우리가 직접 구운 지도 — 외부 서버 없이 항상 동작" },
} as const;
export type Basemap = keyof typeof BASEMAPS;
export type Settings = { basemap: Basemap; updatedAt?: string };

const FILE = path.resolve(process.env.SETTINGS_FILE ?? "var/settings.json");
const DEFAULTS: Settings = { basemap: "vworld" };

// Object.hasOwn — `in` 은 "__proto__"·"toString" 같은 상속 속성 이름도 통과시킨다
export const isBasemap = (v: unknown): v is Basemap => typeof v === "string" && Object.hasOwn(BASEMAPS, v);

export async function getSettings(): Promise<Settings> {
  try {
    const j = JSON.parse(await readFile(FILE, "utf8"));
    // 아는 칸만 꺼낸다 — 파일 값도 같은 검사를 거쳐 틀리면 기본값
    return {
      basemap: isBasemap(j?.basemap) ? j.basemap : DEFAULTS.basemap,
      ...(typeof j?.updatedAt === "string" ? { updatedAt: j.updatedAt } : {}),
    };
  } catch {
    return DEFAULTS;
  }
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch, updatedAt: new Date().toISOString() };
  await mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(next, null, 2));
  await rename(tmp, FILE);
  return next;
}

/** 브라우저에 넘길 브이월드 키 — 타일 주소에 들어가므로 원래 공개되는 값(도메인 제한으로 보호) */
export const vworldKey = () => process.env.VWORLD_KEY?.trim() || "";
