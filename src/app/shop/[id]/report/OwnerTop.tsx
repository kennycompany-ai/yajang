"use client";
// 할 일 화면 윗부분 — 신고 여부·가게 정보·알림 켬을 이 브라우저 기록(owner-store)에서 읽어 그린다 (T-169 · §10).
// 서버 그림(SSR)·처음 온 사람 = 「아직 신고 안 함」 화면. 표·조문 등 나머지는 page.tsx(SSR) 그대로.
import { useEffect, useState, type ReactNode } from "react";
import { ActionButton, Icon, OwnerHero, ownerStyles as o, StepBar, TaskCard, type IconName } from "@/components/owner";
import { answer, setAlarm } from "@/lib/owner-store";
import { closesBefore, hasGrill, hourText, korTime, nextAlarm } from "@/lib/profile";
import { ALARM_TITLE, alarmBody, askPermission, notify, scheduleAt, type Perm } from "@/lib/notify";
import { useShop } from "@/lib/use-owner-store";
import s from "./page.module.css";

type Al = { alert: string; stop: string; est: boolean } | null;

/** 다음 알림 시각(24시간 안, 영업 요일만) — 휴대폰 시계가 한국 시간이라고 본다 */
function nextAt(alert: string, days: string[] | null, now = new Date()): Date | null {
  const [h, m] = alert.split(":").map(Number);
  for (let i = 0; i < 2; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, h, m);
    const day = "일월화수목금토"[d.getDay()];
    if (d > now && (!days?.length || days.includes(day))) return d;
  }
  return null;
}
type Todo = { k: string; icon: IconName; title: ReactNode; sub: ReactNode; actions?: ReactNode };

export default function OwnerTop({
  shopId, shopName, base, al, houseD, unfiledTodos, done,
}: { shopId: string; shopName: string; base: string; al: Al; houseD: number | null; unfiledTodos: ReactNode; done?: string }) {
  const { rec, ready } = useShop(shopId);
  const [perm, setPerm] = useState<Perm | null>(null);
  const [sent, setSent] = useState<"os" | "inpage" | null>(null);
  const filed = rec?.yajang === "yes" ? !!rec.filed : done === "yes_filed";
  const info = rec?.info ?? null;
  const alarmOn = !!rec?.alarmOn;
  const area = info?.outdoor && info.outdoorArea ? `?out=${info.outdoorArea}` : "";
  const grill = hasGrill(info);
  const url = `${base}/report`;
  const body = al ? alarmBody(korTime(al.stop)) : "";

  // 정해진 시각 알림 — 이 화면이 열려 있거나 뒤에 있을 때만 (앱이 완전히 닫혀도 울리는 서버 알림은 다음 단계)
  const days = info?.openDays.join("") ?? "";
  const close = info?.closeTime ?? null;
  useEffect(() => {
    if (!filed || !alarmOn || !al || closesBefore(close, al.alert)) return;
    const at = nextAt(al.alert, days ? days.split("") : null);
    return at ? scheduleAt(at, ALARM_TITLE, body, url) : undefined;
  }, [filed, alarmOn, al, days, close, body, url]);

  async function turnOn() {
    setPerm(await askPermission()); // 버튼을 누른 순간 휴대폰이 「알림 허용」을 묻는다
    setAlarm(shopId, true);
  }
  async function sendNow() {
    setSent(await notify(ALARM_TITLE, body, url)); // 허용 = 진짜 휴대폰 알림, 아니면 화면 위 알림
  }

  const alarmSub = (() => {
    if (!al) return "이 자리는 조례상 바깥 영업 금지 시간이 없어요";
    if (!alarmOn) return `${korTime(al.stop)}부터 가게 밖 영업이 안 돼요${al.est ? "(추정)" : ""} · 30분 전에 알려 드려요`;
    if (info && closesBefore(info.closeTime, al.alert)) return `${hourText(info.closeTime!)}에 닫으셔서 알림이 울리지 않아요`;
    const n = info ? nextAlarm(info, al.alert) : null;
    if (!n) return `영업하는 날 ${korTime(al.alert)}에 「30분 뒤 바깥 영업 금지」를 알려 드려요`;
    const off = n.off.length ? ` (${n.off.join("·")}요일은 쉬는 날이라 안 울려요)` : "";
    return <span data-testid="next-alarm">다음 알림: {n.today ? "오늘" : `${n.day}요일`} {korTime(al.alert)}{off}</span>;
  })();

  const grillTodo: Todo[] = grill
    ? [{ k: "grill", icon: "fire" as IconName, title: "바깥에서 굽기는 안 돼요", sub: "고기는 안에서 구워 내가세요" }]
    : [];
  const filedTodos: Todo[] = [
    { k: "speaker", icon: "house", title: "밤 10시부터 스피커 끄기", sub: houseD != null ? `앞집이 ${houseD}m 거리예요` : "밤 10시부터 소음 기준이 낮아져요" },
    ...grillTodo,
    al
      ? {
          k: "alert", icon: "clock", title: alarmOn ? "알림이 켜졌어요" : `${korTime(al.alert)} 알림 받기`, sub: alarmSub,
          actions: !alarmOn
            ? <p className={s.permHint} data-testid="perm-hint">버튼을 누르면 「알림 허용」 창이 떠요. 「허용」을 눌러 주세요.</p>
            : perm === "denied" || perm === "unsupported"
              ? <p className={s.permHint} data-testid="perm-hint">휴대폰 알림이 꺼져 있어서 이 화면 위에 알려 드려요. 이 화면을 열어 두세요.</p>
              : null,
        }
      : { k: "alert", icon: "clock", title: "조례 시간 제한 없음 — 알림 없음", sub: alarmSub },
  ];
  const count = filed ? filedTodos.filter((x) => x.k !== "alert" || al).length : 2 + grillTodo.length;

  const btn = `${o.btn} ${o.primary}`;
  const primary = !filed
    ? <ActionButton a={{ label: "신청서 초안 받기", href: `${base}/draft${area}`, icon: "doc" }} primary />
    : al
      ? alarmOn
        ? <button type="button" className={btn} onClick={sendNow}><Icon name="clock" />지금 알림 보내 보기 (시연)</button>
        : <button type="button" className={btn} onClick={turnOn}><Icon name="clock" />{korTime(al.alert)} 알림 받기</button>
      : <ActionButton a={{ label: "참고 도면 받기", href: `${base}/plan${area}`, icon: "doc" }} primary />;

  return (
    <div data-store={ready ? "ready" : "ssr"} data-filed={filed ? "yes" : "no"}>
      <StepBar now={filed ? 4 : 3} />
      <OwnerHero q={shopName}>사장님, 할 일이 <em>{count}가지</em> 남았어요</OwnerHero>
      <p className={s.profileLink}>
        <a href={`${base}/profile`} data-testid="profile-link">{info ? "가게 정보 고치기" : "가게 정보 알려 주기 (1분)"}</a>
      </p>

      {(done === "yes_filed" || done === "yes_unfiled") && <p className={s.ok} role="status">✓ 기록했어요</p>}
      {sent === "os" && <p className={s.ok} role="status" data-testid="sent-os">✓ 휴대폰 알림을 보냈어요</p>}

      {filed
        ? filedTodos.map((t) => (
            <div key={t.k} data-todo={t.k}>
              <TaskCard icon={t.icon} title={t.title}><p className={s.tSub}>{t.sub}</p>{t.actions}</TaskCard>
            </div>
          ))
        : <>{unfiledTodos}{grillTodo.map((t) => (
            <div key={t.k} data-todo={t.k}><TaskCard icon={t.icon} title={t.title}><p className={s.tSub}>{t.sub}</p></TaskCard></div>
          ))}</>}

      <div className={o.barSpace} aria-hidden="true" />
      <div className={o.bar} data-testid="action-bar">{primary}</div>
    </div>
  );
}

/** 「더 보기」 안 신고 상태 바꾸기 — 이 브라우저 기록만 바꾼다 */
export function StateToggle({ shopId, done }: { shopId: string; done?: string }) {
  const { rec } = useShop(shopId);
  const filed = rec?.yajang === "yes" ? !!rec.filed : done === "yes_filed";
  return (
    <div className={s.stateRow}>
      <span>신고 상태: <b>{filed ? "바깥 신고 했어요" : "아직 안 했어요"}</b></span>
      <span className={s.toggle}>
        <button type="button" className={filed ? s.tOff : s.tOn} aria-pressed={!filed} onClick={() => answer(shopId, "yes_unfiled")}>아직 안 했어요</button>
        <button type="button" className={filed ? s.tOn : s.tOff} aria-pressed={filed} onClick={() => answer(shopId, "yes_filed")}>바깥 신고 했어요</button>
      </span>
    </div>
  );
}
