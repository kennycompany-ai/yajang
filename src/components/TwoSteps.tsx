// 사장님은 두 가지만 (T-180) — ① 상호명 검색 → ② 야장 신청 체크리스트(신청은 사장님이 직접 — 대행 아님). 나머지(시간·점검표·신청서·구청 확인)는 이어서 알아서.
export default function TwoSteps({ now, compact = false }: { now: 1 | 2 | 3; compact?: boolean }) {
  const st = (n: 1 | 2) => (now > n ? "done" : now === n ? "on" : "");
  return (
    <div className={`two-steps${compact ? " compact" : ""}`} data-testid="two-steps">
      <ol>
        <li className={st(1)} aria-current={now === 1 ? "step" : undefined}><span className="n">{now > 1 ? "✓" : "1"}</span>상호명 검색</li>
        <li className={st(2)} aria-current={now === 2 ? "step" : undefined}><span className="n">{now > 2 ? "✓" : "2"}</span>야장 신청 체크리스트</li>
      </ol>
      {!compact && <p>이 두 가지면 시간·점검표·신청서·구청 확인까지 이어져요</p>}
    </div>
  );
}
