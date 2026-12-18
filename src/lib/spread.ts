// 같은 자리(같은 건물 좌표) 가게 점을 지도에서 나란히 펼치기 (Kenny 지시 2026-12-19 — 남현동 190곳 중 136곳이 41개 좌표에 겹침).
// 실제 좌표는 그대로 두고 화면 픽셀로만 옮긴다(아이콘 icon-offset). 줌에 따라 점 크기가 바뀌므로 간격도 줌 단계별로 맞춘다.
// 사장님 지도(BigMap)·구청 지도(GuMap) 가 같이 쓴다.

/** 칸 단위 위치 [가로, 세로] — 가운데가 0. 한 줄 최대 4칸 */
export type Slot = [number, number];

export function spreadSlots(pts: { id: string; lon: number; lat: number }[]): Map<string, Slot> {
  const groups = new Map<string, string[]>();
  for (const p of pts) {
    const k = `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`;
    const g = groups.get(k);
    if (g) { if (!g.includes(p.id)) g.push(p.id); } else groups.set(k, [p.id]);
  }
  const out = new Map<string, Slot>();
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    const n = ids.length;
    const cols = n <= 4 ? n : Math.ceil(n / Math.ceil(n / 4));
    const rows = Math.ceil(n / cols);
    ids.forEach((id, i) => {
      const r = Math.floor(i / cols);
      const inRow = r === rows - 1 ? n - cols * (rows - 1) : cols;
      const c = i % cols;
      out.set(id, [c - (inRow - 1) / 2, r - (rows - 1) / 2]);
    });
  }
  return out;
}

/** 줌 단계 — 가게 점·네모 크기가 이 단계에서 정해져 있다 */
export const SPREAD_Z = [13, 15, 17, 19] as const;
/** 한 칸 간격(화면 px) — 각 줌 단계의 네모 한 변(가장 큰 표시) + 여백 */
export const SLOT_PX = [7, 13, 20, 27] as const;

/** 지금 줌에서 한 칸 간격(px) — 누르기 판정용 */
export function slotPxAt(z: number): number {
  if (z <= SPREAD_Z[0]) return SLOT_PX[0];
  for (let i = 1; i < SPREAD_Z.length; i++) {
    if (z <= SPREAD_Z[i]) { const t = (z - SPREAD_Z[i - 1]) / (SPREAD_Z[i] - SPREAD_Z[i - 1]); return SLOT_PX[i - 1] + t * (SLOT_PX[i] - SLOT_PX[i - 1]); }
  }
  return SLOT_PX[SLOT_PX.length - 1];
}

/** 화면에서 옮길 픽셀 */
export function slotOffsetPx(s: Slot | undefined, z: number): [number, number] {
  if (!s) return [0, 0];
  const px = slotPxAt(z);
  return [s[0] * px, s[1] * px];
}

/**
 * icon-offset 식 — icon-offset 은 icon-size 를 곱해 그려지므로 단계별로 (칸 × 간격 ÷ 그 단계 icon-size) 로 넣는다.
 * iconSize = 각 SPREAD_Z 단계에서 그 레이어의 icon-size 값.
 */
export function iconOffsetExpr(slots: Map<string, Slot>, iconSize: readonly number[]): unknown {
  if (!slots.size) return ["literal", [0, 0]];
  const stop = (i: number) => {
    const k = SLOT_PX[i] / iconSize[i];
    return ["match", ["get", "id"], ...[...slots].flatMap(([id, s]) => [id, ["literal", [s[0] * k, s[1] * k]]]), ["literal", [0, 0]]];
  };
  return ["interpolate", ["linear"], ["zoom"], ...SPREAD_Z.flatMap((z, i) => [z, stop(i)])];
}

/** 고른 가게 테두리(circle-translate) — 그 가게 칸만큼 줌 단계별 px */
export function translateExpr(s: Slot | undefined): unknown {
  if (!s) return ["literal", [0, 0]];
  return ["interpolate", ["linear"], ["zoom"], ...SPREAD_Z.flatMap((z, i) => [z, ["literal", [s[0] * SLOT_PX[i], s[1] * SLOT_PX[i]]]])];
}

/** 가게 점 그림(흰 테두리 원) — 지름 20 논리 px, pixelRatio 2 */
export function dotImage(color: string): ImageData {
  const n = 40, c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(n / 2, n / 2, n / 2, 0, Math.PI * 2); g.fill();
  g.fillStyle = color; g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 3, 0, Math.PI * 2); g.fill();
  return g.getImageData(0, 0, n, n);
}
