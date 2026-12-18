// 도면 인쇄판 (T-203) — 인쇄·PDF 때만 보이는 A4 세로 1장: 머리 정보 → 도면 → 범례 → 주의 1줄.
// 화면에서는 숨기고(.plan-print), 인쇄 때는 이것만 남긴다(globals.css @media print).
import DocCode from "./DocCode";
import { encodeDoc, kstDate } from "@/lib/doccode";

export default function PlanPrint({ shopId, name, addr, area, scale, center, children }: {
  shopId: string; name: string; addr: string; area: number | null; scale: string; center: string; children: React.ReactNode;
}) {
  const issued = kstDate();
  const code = area != null ? encodeDoc({ shopId, area, issued }) : null;
  return (
    <section className="plan-print" aria-hidden="true">
      <h1 className="pp-title">가게 앞 참고 도면</h1>
      <table className="pp-info"><tbody>
        <tr><th>가게</th><td>{name}</td><th>작성일</th><td>{issued}</td></tr>
        <tr><th>주소</th><td colSpan={3}>{addr}</td></tr>
        <tr><th>바깥 면적</th><td>{area != null ? `${area}㎡` : "실측 ______ ㎡"}</td><th>축척</th><td>{scale}</td></tr>
        <tr><th>도로 중심선 거리</th><td colSpan={3}>{center}</td></tr>
        <tr><th>문서확인번호</th><td colSpan={3}><b>{code ?? "—"}</b> · 확인: yajang.kennycompany.co.kr/check</td></tr>
      </tbody></table>
      <div className="pp-fig">{children}</div>
      <p className="pp-legend">
        <span><i className="pp-k shop" />가게</span>
        <span><i className="pp-k area" />바깥 영업 공간</span>
        <span><i className="pp-k road" />도로</span>
        <span><i className="pp-k center" />도로 중심선·비워 둘 폭</span>
      </p>
      <p className="pp-foot">참고 도면 · 최종 판단은 구청</p>
      <div style={{ display: "none" }}>{code ? <DocCode shopId={shopId} area={area} name={name} /> : null}</div>
    </section>
  );
}
