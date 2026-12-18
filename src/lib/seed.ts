// 기본 체험 데이터 (T-217) — 처음 들어온 브라우저(yj.v1.* 키가 하나도 없음)에 한 번 심는다.
// 모든 접속자의 출발 상태 = 「내 가게」 명문삼겹살(신고 완료·가게 정보·5단계 ✓·문서확인번호·알림 4건).
// 서버 저장·DB·공유 없음 — 코드 상수를 각자 브라우저에 복사할 뿐, 이후 바뀐 값은 그 브라우저에만 남는다.
// 날짜·시각은 화면을 연 날 기준. 「내 기록 지우기」로 키가 모두 지워지면 다시 심는다.
import { encodeDoc, kstDate } from "./doccode";
import { CHANGE_EVENT, DOCS_KEY, INBOX_KEY, PREFIX, shopKey, type DocEntry, type InboxItem, type ShopRecord } from "./owner-store";
import { applyKey, type ApplyRec } from "./apply-store";

export const SEED_SHOP = { id: "3200000-101-2012-00235", name: "명문삼겹살" } as const;
export const SEEDED_KEY = `${PREFIX}seeded`;
const AREA = 8.1;

function hasAny(s: Storage) {
  for (let i = 0; i < s.length; i++) if (s.key(i)?.startsWith(PREFIX)) return true;
  return false;
}
const iso = (d: string, hm: string) => new Date(`${d}T${hm}:00+09:00`).toISOString();

/** 비어 있으면 기본값을 심는다. 심었으면 true */
export function seedIfEmpty(): boolean {
  let s: Storage;
  try { s = window.localStorage; } catch { return false; }
  try {
    if (hasAny(s)) return false;
    const today = kstDate();
    const y = kstDate(new Date(Date.now() - 24 * 3600 * 1000));
    const { id, name } = SEED_SHOP;
    const enc = encodeURIComponent(id);
    const rec: ShopRecord = {
      yajang: "yes", filed: true, alarmOn: true, converted: false, name, alert: "22:30", stop: "23:00",
      info: { openDays: ["월", "화", "수", "목", "금", "토"], openTime: "17:00", closeTime: "23:00", outdoor: true, outdoorArea: AREA, tables: 2, menuTypes: ["구이"], menus: ["삼겹살", "목살"] },
      updatedAt: new Date().toISOString(),
    };
    const code = encodeDoc({ shopId: id, area: AREA, issued: today });
    const at = new Date().toISOString();
    const apply: ApplyRec = {
      done: { plan: true, road: true, report: true }, area: AREA, own: { photo: true, roadPermit: true },
      files: [
        { k: "plan", label: "참고 도면 PDF", href: `/shop/${enc}/plan?rf_L=6&rf_D=1.35`, at },
        { k: "road24", label: "도로점용허가 신청서 초안 PDF", href: `/shop/${enc}/permit?out=${AREA}`, at },
        { k: "draft", label: "영업장 면적 변경신고서 초안 PDF", href: `/shop/${enc}/draft?out=${AREA}`, at },
      ],
    };
    const docs: DocEntry[] = code ? [{ code, shopId: id, name, area: AREA, issued: today, createdAt: at }] : [];
    // 알림함: 오늘은 브리핑 1건(아직 안 온 시각의 알림은 넣지 않는다 — 미래 알림이 먼저 보이던 문제), 어제는 하루치 3건(읽음)
    const now = new Date().toISOString();
    const close = "30분 뒤(밤 11시)부터 가게 밖 영업이 끝나요. 손님께 알리고 정리를 시작하세요";
    const inbox: InboxItem[] = [
      { id: `daily:${id}:${today}`, shopId: id, name, kind: "daily", date: today, at: iso(today, "16:00") < now ? iso(today, "16:00") : now, title: "오늘의 가게 브리핑", body: "오늘 밤 날씨·인파와 정리 시각을 확인하세요", read: false },
      { id: `close:${id}:${y}`, shopId: id, name, kind: "close", date: y, at: iso(y, "22:30"), title: "밤 10시 30분 정리 알림", body: close, read: true },
      { id: `live:${id}:${y}`, shopId: id, name, kind: "live", date: y, at: iso(y, "18:30"), title: "밤 인파·날씨", body: "사당역 주변 인파와 바깥 날씨를 골목 레이더에서 보세요", read: true },
      { id: `daily:${id}:${y}`, shopId: id, name, kind: "daily", date: y, at: iso(y, "16:00"), title: "오늘의 가게 브리핑", body: "그날 밤 날씨·인파와 정리 시각", read: true },
    ];
    s.setItem(shopKey(id), JSON.stringify(rec));
    s.setItem(applyKey(id), JSON.stringify(apply));
    s.setItem(DOCS_KEY, JSON.stringify(docs));
    s.setItem(INBOX_KEY, JSON.stringify(inbox));
    s.setItem(SEEDED_KEY, "1");
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return true;
  } catch { return false; }
}
