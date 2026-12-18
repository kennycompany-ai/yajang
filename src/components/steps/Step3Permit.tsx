"use client";
// ③ 도로·땅 사용 허가 — 도로일 때 본문 (T-199). 도로점용허가 신청서(별지 24호) 초안 미리보기 + 「신청서 PDF 받기」 + 「도면 PDF 받기」.
// 제출처·기한(5일)·수수료는 app 카드가 보여 준다. 사유지면 렌더하지 않는다(app 의 사용계약서 안내).
import Link from "next/link";
import { addApplyFile } from "@/lib/apply-store";
import { useApply } from "@/lib/use-apply";

export default function Step3Permit({ shopId, roadOrPrivate = "road" }: { shopId: string; roadOrPrivate?: "road" | "private" | "unknown" }) {
  const ap = useApply(shopId);
  if (roadOrPrivate === "private") return null; // 도로·모름이면 보여 준다
  const enc = encodeURIComponent(shopId);
  const area = ap.area;
  const permitHref = `/shop/${enc}/permit?${area ? `out=${area}&` : ""}print=1`;
  const planFile = ap.files.find((f) => f.k === "plan");
  const planHref = planFile ? `${planFile.href}${planFile.href.includes("?") ? "&" : "?"}print=1` : `/shop/${enc}/plan?print=1`;
  return (
    <div className="s3" data-testid="step3">
      <section className="s3-card" aria-labelledby="s3p-h">
        <h3 id="s3p-h" className="s3-h">도로점용허가 신청서 초안 <span className="s3-sub">도로법 시행규칙 별지 제24호</span></h3>
        <dl className="s3-form" data-testid="s3-permit">
          <div><dt>점용 목적</dt><dd>식품접객업 옥외영업 — 이동식 테이블·의자 설치</dd></div>
          <div><dt>점용 장소</dt><dd>가게 주소 앞 도로 (첨부 도면 참조)</dd></div>
          <div><dt>점용 면적</dt><dd>{area ? <b>{area}㎡ (② 도면 값)</b> : "② 도면에서 면적을 정하면 채워져요"}</dd></div>
          <div><dt>점용 기간</dt><dd>허가일부터 1년 (바꿀 수 있어요)</dd></div>
          <div><dt>점용물 구조</dt><dd>이동식 — 고정 시설 없음</dd></div>
          <div><dt>신청인</dt><dd>성명·주소·전화는 PDF 에 직접 적기</dd></div>
        </dl>
        <Link className="s3-btn" href={permitHref} target="_blank" onClick={() => addApplyFile(shopId, { k: "road24", label: "도로점용허가 신청서 초안 PDF", href: permitHref.replace(/&?print=1/, "") })} data-testid="s3-permit-pdf">신청서 PDF 받기</Link>
        <Link className="s3-btn ghost" href={planHref} target="_blank" data-testid="s3-plan-pdf">도면 PDF 받기 <span className="s3-sub">(설계도면 · 1,200분의 1 이상 · 도로 중심선 거리 표시)</span></Link>
      </section>
    </div>
  );
}
