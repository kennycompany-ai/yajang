"use client";
// 사장님 가게 정보 입력 — 큰 버튼 선택식, 브라우저에만 저장 (T-169). 구이를 고르면 바로 바깥 조리 경고.
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ownerStyles as o, Signal, Signals } from "@/components/owner";
import { answer, EMPTY_INFO, readShop, saveInfo } from "@/lib/owner-store";
import { CLOSE_OPTS, DAYS, hourText, MENU_TYPES, OPEN_OPTS, TABLE_OPTS, type Day, type ShopInfo as Profile } from "@/lib/profile";
import s from "./profile.module.css";

export default function ProfileForm({ shopId, next, skipIfSaved, ans }: { shopId: string; next: string; skipIfSaved: boolean; ans?: "yes_filed" | "yes_unfiled" }) {
  const router = useRouter(); // 모달(지도 위) 안에서도 같은 흐름으로 이동
  const [p, setP] = useState<Profile>(EMPTY_INFO);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (ans) answer(shopId, ans); // 옛 form POST(/api/checkin) 로 온 답을 이 브라우저에 기록
    const saved = readShop(shopId)?.info ?? null;
    if (saved && skipIfSaved) { router.replace(next); return; }
    if (saved) setP(saved);
    setLoaded(true);
  }, [shopId, next, skipIfSaved, ans, router]);

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  const toggle = <T extends string>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const grill = p.menuTypes.includes("구이");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!saveInfo(shopId, p)) { setErr("이 브라우저에 저장할 수 없어요 (사생활 보호 모드 등). 보고서는 그대로 볼 수 있어요."); return; }
    router.push(next);
  }

  const chip = (on: boolean) => `${s.chip}${on ? ` ${s.on}` : ""}`;

  return (
    <form id="profile" onSubmit={submit} className={s.form} data-loaded={loaded ? "1" : "0"} aria-label="사장님 가게 정보">
      <fieldset className={s.q}>
        <legend>영업하는 요일</legend>
        <div className={s.days}>
          {DAYS.map((d) => (
            <button key={d} type="button" className={chip(p.openDays.includes(d))} aria-pressed={p.openDays.includes(d)} onClick={() => set("openDays", toggle<Day>(p.openDays, d))}>{d}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className={s.q}>
        <legend>몇 시에 열어요?</legend>
        <div className={s.grid}>
          {OPEN_OPTS.map((t) => (
            <button key={t} type="button" className={chip(p.openTime === t)} aria-pressed={p.openTime === t} onClick={() => set("openTime", t)}>{hourText(t)}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className={s.q}>
        <legend>밤 몇 시까지 해요?</legend>
        <div className={s.grid}>
          {CLOSE_OPTS.map((t) => (
            <button key={t} type="button" className={chip(p.closeTime === t)} aria-pressed={p.closeTime === t} onClick={() => set("closeTime", t)}>{hourText(t)}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className={s.q}>
        <legend>가게 밖 자리를 쓰세요?</legend>
        <div className={s.grid2}>
          <button type="button" className={chip(p.outdoor === true)} aria-pressed={p.outdoor === true} onClick={() => set("outdoor", true)}>네, 써요</button>
          <button type="button" className={chip(p.outdoor === false)} aria-pressed={p.outdoor === false} onClick={() => set("outdoor", false)}>아니요</button>
        </div>
        {p.outdoor && (
          <>
            <label className={s.field}>
              <span>바깥 자리 넓이 (㎡) — 모르면 비워 두세요</span>
              <input type="number" inputMode="decimal" min={0} max={204} step={0.1} value={p.outdoorArea ?? ""} onChange={(e) => set("outdoorArea", e.target.value === "" ? null : Number(e.target.value))} className={s.input} />
              {p.outdoorArea ? <span className={s.hint}>약 {Math.round(p.outdoorArea / 3.3058)}평</span> : null}
            </label>
            <p className={s.sub}>테이블은 몇 개예요?</p>
            <div className={s.grid}>
              {TABLE_OPTS.map((t) => (
                <button key={t.v} type="button" className={chip(p.tables === t.v)} aria-pressed={p.tables === t.v} onClick={() => set("tables", t.v)}>{t.label}</button>
              ))}
            </div>
          </>
        )}
      </fieldset>

      <fieldset className={s.q}>
        <legend>어떤 메뉴를 팔아요? (여러 개 고르기)</legend>
        <div className={s.grid}>
          {MENU_TYPES.map((m) => (
            <button key={m} type="button" className={chip(p.menuTypes.includes(m))} aria-pressed={p.menuTypes.includes(m)} onClick={() => set("menuTypes", toggle<string>(p.menuTypes, m))}>{m}</button>
          ))}
        </div>
        {grill && (
          <div className={s.warn} data-testid="grill-warn">
            <Signals>
              <Signal level="no" then="가게 안에서 만들어 내가세요">가게 밖에서는 음식을 굽거나 조리할 수 없어요</Signal>
            </Signals>
          </div>
        )}
        <p className={s.sub}>대표 메뉴 (3개까지, 가격은 안 적어요)</p>
        {[0, 1, 2].map((i) => (
          <input key={i} aria-label={`대표 메뉴 ${i + 1}`} className={s.input} maxLength={30} value={p.menus[i] ?? ""} placeholder={["예: 삼겹살", "예: 된장찌개", "예: 소주"][i]}
            onChange={(e) => { const m = [...p.menus]; m[i] = e.target.value; set("menus", m.slice(0, 3)); }} />
        ))}
      </fieldset>

      <p className={s.privacy}>이 정보는 이 휴대폰(브라우저)에만 저장돼요. 서버로 보내지 않고 다른 사람과 공유되지 않아요.</p>
      {err && <p className={s.err} role="alert">{err}</p>}

      <div className={o.barSpace} aria-hidden="true" />
      <div className={o.bar} data-testid="action-bar">
        <button type="submit" className={`${o.btn} ${o.primary}`}>저장하고 할 일 보기</button>
      </div>
    </form>
  );
}
