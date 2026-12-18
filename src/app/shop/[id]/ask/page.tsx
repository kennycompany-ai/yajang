// 신고 여부 묻기 — 한 화면 한 질문 (T159 §7-3). 답은 이 브라우저에만 저장(/shop/{id}/go, §10)하고 보고서로 간다.
import Link from "next/link";
import { notFound } from "next/navigation";
import { getShopAny } from "@/lib/shops";
import { TEL } from "@/lib/contacts";
import OwnerClear from "@/components/OwnerClear";
import { ActionBar, CallButton, More, OwnerFoot, OwnerHero, OwnerPage, PlainTerm } from "@/components/owner";
import TwoSteps from "@/components/TwoSteps";

export default async function AskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getShopAny(decodeURIComponent(id));
  if (!s) notFound();
  return (
    <main className="wrap shop">
      <p><Link href={`/shop/${encodeURIComponent(s.id)}`} className="muted">← {s.name}</Link></p>
      <OwnerPage>
        <TwoSteps now={3} compact />
        <p className="ask-done" data-testid="ask-done">✓ 야장 신청 체크리스트를 시작했어요. <b>아래는 선택</b> — 추가로 알려 주시면 더 맞춰 드려요.</p>
        <OwnerHero q={`(선택) ${s.name}`}>
          가게 밖 자리, 구청에 <PlainTerm plain="신고" legal="옥외영업 신고 · 영업장 면적 변경신고 (식품위생법 시행규칙 제43조)" />하셨어요?
        </OwnerHero>
        <p className="owner-lead">모르면 「아직이요」를 누르세요 — 신고하는 순서·서류·비용을 먼저 보여 드리고, 나중에 바꿀 수 있어요.</p>
        <More label="잘 모르겠어요">
          <p>가게 밖 자리를 넣어 「영업장 면적 변경신고」를 했다면 신고증에 바깥 면적이 적혀 있어요. 모르면 구청 위생 담당에 물어보세요.</p>
          {s.pilot ? <CallButton num={TEL.hygiene.num} label="위생과 전화" /> : <p>{s.gu} 위생 담당 부서에 물어보세요.</p>}
        </More>
        <OwnerFoot />
        <OwnerClear />
        <ActionBar
          primary={{ label: "네, 했어요", href: `/shop/${encodeURIComponent(s.id)}/go?kind=yes_filed` }}
          secondary={{ label: "아직이요", href: `/shop/${encodeURIComponent(s.id)}/go?kind=yes_unfiled` }} />
      </OwnerPage>
    </main>
  );
}
