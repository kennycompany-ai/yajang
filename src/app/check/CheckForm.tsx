"use client";
// 문서확인번호 입력 — GET /check?code=… (JS 없이도 동작). modal=true 면 화면을 바꾸지 않고 서류 확인을 모달로 연다 (구청 대시보드).
import { useRouter } from "next/navigation";
import { normalize, pretty } from "@/lib/doccode";
import s from "./check.module.css";

export default function CheckForm({ value = "", big = false, modal = false }: { value?: string; big?: boolean; modal?: boolean }) {
  const router = useRouter();
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (!modal) return;
    const raw = String(new FormData(e.currentTarget).get("code") ?? "").trim();
    if (!raw) return;
    e.preventDefault();
    const t = normalize(raw);
    router.push(`/check/${encodeURIComponent(t.length === 12 ? pretty(t) : raw)}`, { scroll: false });
  }
  return (
    <form action="/check" method="get" onSubmit={onSubmit} className={`${s.form}${big ? ` ${s.big}` : ""}`} role="search" aria-label="문서확인번호로 서류 확인">
      <label htmlFor="doc-code" className={s.label}>문서확인번호</label>
      <div className={s.row}>
        <input id="doc-code" name="code" defaultValue={value} placeholder="YJ-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} inputMode="text" className={s.input} />
        <button type="submit" className={s.go}>서류 확인</button>
      </div>
      <p className={s.hint}>서류 아래쪽 번호를 넣어 주세요. 대소문자·하이픈은 상관없어요.</p>
    </form>
  );
}
