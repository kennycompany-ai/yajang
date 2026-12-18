// ②·④ 단계 본문 확인 화면 (T-199) — app 의 5단계 틀(/apply?step=) 에 꽂기 전 확인·직접 링크용
import { notFound } from "next/navigation";
import { getShopAny } from "@/lib/shops";
import Step2Plan from "@/components/steps/Step2Plan";
import Step4Report from "@/components/steps/Step4Report";
import Step3Permit from "@/components/steps/Step3Permit";

export default async function DocsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getShopAny(decodeURIComponent(id));
  if (!s) notFound();
  return (
    <main className="wrap shop">
      <h1 className="owner-name">{s.name}</h1>
      <h2 className="fold-h">② 도면 그리기</h2>
      <Step2Plan shopId={s.id} />
      <h2 className="fold-h" style={{ marginTop: 32 }}>③ 도로·땅 사용 허가</h2>
      <Step3Permit shopId={s.id} roadOrPrivate="road" />
      <h2 className="fold-h" style={{ marginTop: 32 }}>④ 영업장 면적 변경신고</h2>
      <Step4Report shopId={s.id} />
    </main>
  );
}
