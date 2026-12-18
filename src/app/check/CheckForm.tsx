// 문서확인번호 입력 — GET /check?code=… (JS 없이 동작)
import s from "./check.module.css";

export default function CheckForm({ value = "", big = false }: { value?: string; big?: boolean }) {
  return (
    <form action="/check" method="get" className={`${s.form}${big ? ` ${s.big}` : ""}`} role="search" aria-label="문서확인번호로 서류 확인">
      <label htmlFor="doc-code" className={s.label}>문서확인번호</label>
      <div className={s.row}>
        <input id="doc-code" name="code" defaultValue={value} placeholder="YJ-XXXX-XXXX-XXXX" autoComplete="off" spellCheck={false} inputMode="text" className={s.input} />
        <button type="submit" className={s.go}>서류 확인</button>
      </div>
      <p className={s.hint}>서류 아래쪽 번호를 넣어 주세요. 대소문자·하이픈은 상관없어요.</p>
    </form>
  );
}
