"use client";
// ④ 영업장 면적 변경신고 — 브라우저 부분 (T-199). 면적 기본값 = ② 에서 정한 값(apply-store area).
// 「신청서 PDF 받기」 = 문서확인번호 발급(addDoc → 「내 서류」) + 신청 기록 파일(k:"draft") + ④ 완료.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { encodeDoc, kstDate } from "@/lib/doccode";
import { addDoc } from "@/lib/owner-store";
import { addApplyFile, setApplyArea, setStepDone } from "@/lib/apply-store";
import { useApply } from "@/lib/use-apply";
import MapFocusButton from "./MapFocusButton";

const n1 = (x: number) => Math.round(x * 10) / 10;

export default function Step4Client({ shopId, name, addr, gu, kind, fa, onRoad, lon, lat }: {
  shopId: string; name: string; addr: string; gu: string; kind: string; fa: number | null; onRoad: boolean; lon: number; lat: number;
}) {
  const ap = useApply(shopId);
  const [As, setA] = useState("");
  useEffect(() => { if (!As && ap.area) setA(String(ap.area)); }, [ap.area, As]);
  const x = Number(As);
  const area = As.trim() && Number.isFinite(x) && x > 0 && x <= 204.7 ? n1(x) : null;
  const issued = kstDate();
  const code = useMemo(() => (area ? encodeDoc({ shopId, area, issued }) : null), [shopId, area, issued]);
  const enc = encodeURIComponent(shopId);
  const plan = ap.files.find((f) => f.k === "plan");
  const href = `/shop/${enc}/draft?${area ? `out=${area}&` : ""}print=1`;
  const onPdf = () => {
    if (area) setApplyArea(shopId, area);
    if (code && area) addDoc({ code, shopId, name, area, issued });
    addApplyFile(shopId, { k: "draft", label: "영업장 면적 변경신고서 초안 PDF", href: href.replace(/&?print=1/, "") });
    setStepDone(shopId, "report", true);
  };

  return (
    <div className="s3" data-testid="step4">
      <section className="s3-card" aria-labelledby="s4-form">
        <h3 id="s4-form" className="s3-h">신청서 초안 <span className="s3-sub">영업장 면적 변경신고 · 별지 제41호</span></h3>
        <div className="s3-inputs one">
          <label>바깥 면적<span><input inputMode="decimal" value={As} onChange={(e) => setA(e.target.value)} placeholder="② 도면 값" aria-label="바깥 면적 ㎡" /> ㎡</span></label>
        </div>
        <dl className="s3-form" data-testid="s4-form">
          <div><dt>상호</dt><dd>{name}</dd></div>
          <div><dt>소재지</dt><dd>{addr}</dd></div>
          <div><dt>영업의 종류</dt><dd>{kind}</dd></div>
          <div><dt>변경 전 면적</dt><dd>{fa ? `건물 안 ${fa}㎡ (인허가 등록 값, 참고)` : "직접 적기"}</dd></div>
          <div><dt>변경 후 면적</dt><dd>{area ? <b>건물 밖 {area}㎡ 추가</b> : "② 도면에서 면적을 정하면 자동으로 채워져요"}</dd></div>
          <div><dt>제출처</dt><dd>{gu ? `서울특별시 ${gu}청장` : "관할 구청장"}</dd></div>
        </dl>
        <p className="s3-warn">성명·생년월일·주소·전화번호는 PDF 에 직접 적으세요.</p>
        <Link className="s3-btn" href={href} target="_blank" onClick={onPdf} data-testid="s4-pdf">신청서 PDF 받기</Link>
      </section>

      <section className="s3-card" aria-labelledby="s4-att">
        <h3 id="s4-att" className="s3-h">같이 낼 것</h3>
        <ul className="s4-att" data-testid="s4-att">
          <li><b>{onRoad ? "도로점용 허가증" : "땅·건물 사용 권한 서류"}</b> — {onRoad ? "③ 단계에서 받은 허가증" : "임대차·사용 승낙서 등 (가게 앞이 길이면 도로점용 허가증)"}</li>
          <li><b>가게 앞 참고 도면</b> — {plan ? <Link href={plan.href} target="_blank">② 에서 받은 도면 ✓</Link> : "② 도면 그리기에서 받기"}</li>
          <li><b>바깥 자리 사진</b> — 가게 정면·왼쪽·오른쪽, 바깥 자리 위치 표시</li>
        </ul>
      </section>

      <section className="s3-code" data-testid="s4-code">
        <p className="s3-code-l">문서확인번호</p>
        <p className="s3-code-v">{code ?? "면적을 정하면 번호가 붙어요"}</p>
        <p className="s3-code-h">구청에서 이 번호로 근거를 확인해요 · yajang.kennycompany.co.kr/check</p>
      </section>

      {area && <section className="s3-card" aria-label="지도에 적용"><p className="s3-note">신청한 바깥 구역({area}㎡)이 지도에 그려져요 — 신고 전은 주황, 신고가 끝나면 초록</p><MapFocusButton shopId={shopId} lon={lon} lat={lat} /></section>}
      <p className="s3-submit" data-testid="s4-submit">정부24 「식품영업 신고사항 변경신고」에 첨부하거나 구청에 방문해 내세요 — 사장님이 직접 내요. <b>바꾼 날부터 7일 안</b> · 수수료 9,300원(정부24 8,300원)</p>
    </div>
  );
}
