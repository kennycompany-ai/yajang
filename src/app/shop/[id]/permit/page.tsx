// 도로점용허가 신청서 초안 (T-199 ③) — 도로법 시행규칙 별지 제24호서식(2022. 11. 17. 개정) 칸 배치 그대로.
// 신청인 칸은 비워 두고 사장님이 채운다. 우리가 아는 값만 미리 채운다 — 모르는 값은 빈칸·「구청 확인」(지어내지 않음).
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getShopAny } from "@/lib/shops";
import { parseArea } from "@/lib/area";
import DocCode from "@/components/DocCode";
import AutoPrint from "@/components/AutoPrint";
import PrintButton from "../draft/PrintButton";
import s from "../draft/page.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "도로점용허가 신청서 초안 — 야장 길잡이" };

export default async function PermitPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ out?: string; period?: string; print?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const shop = await getShopAny(decodeURIComponent(id));
  if (!shop) notFound();
  const area = parseArea(sp.out ?? "");
  const period = (sp.period ?? "").trim() || "허가일부터 1년";
  const roadJibun = shop.land?.roads?.map((r) => r.jibun).join(", ");
  const enc = encodeURIComponent(shop.id);
  return (
    <main className={s.page}>
      {sp.print === "1" && <AutoPrint />}
      <div className={s.tools}>
        <p className={s.back}><Link href={`/shop/${enc}`}>← 가게 화면</Link></p>
        <h1 className={s.h1}>{shop.name} — 도로점용허가 신청서 초안</h1>
        <p className={s.lead}>가게 앞 길에 테이블·의자를 놓을 때 구청에 내는 서식(도로법 시행규칙 별지 제24호)에 앱이 아는 값만 미리 채웠어요. 신청인 칸(성명·주소·전화)은 직접 적고, 서명해서 사장님이 직접 내세요.</p>
        <PrintButton className={s.print} />
      </div>
      <article className={s.sheet} aria-label="도로점용허가 신청서 초안" data-testid="permit-sheet">
        <div className={s.stamp} role="note">초안 — 제출 전 본인 확인</div>
        <p className={s.lawline}>■ 도로법 시행규칙 [별지 제24호서식] &lt;개정 2022. 11. 17.&gt;</p>
        <h2 className={s.title}>도로점용허가 신청서</h2>
        <p className={s.small}>※ 뒤쪽의 유의사항 및 작성방법을 읽고 작성하시기 바랍니다. <span className={s.right}>(앞쪽)</span></p>
        <table className={s.form}>
          <colgroup><col style={{ width: "14%" }} /><col style={{ width: "26%" }} /><col style={{ width: "30%" }} /><col style={{ width: "30%" }} /></colgroup>
          <tbody>
            <tr><td colSpan={2}>접수번호</td><td>접수일</td><td>처리기간 뒤쪽 참조 (특별시 일반점용 5일)</td></tr>
            <tr><th rowSpan={4}>신청인</th><td colSpan={3}>성명 <i>(직접 적기)</i></td></tr>
            <tr><td colSpan={2}>상호 <b data-f="상호">{shop.name}</b></td><td>사업자등록번호 <i>(직접 적기)</i></td></tr>
            <tr><td colSpan={3}>주소 <i>(직접 적기)</i></td></tr>
            <tr><td>휴대전화번호</td><td>전화번호</td><td>전자우편</td></tr>
            <tr><th rowSpan={9}>신청내용</th><td colSpan={2}>도로의 종류 <i>(구청 확인)</i></td><td>노선번호(노선명) <i>(구청 확인)</i></td></tr>
            <tr><td colSpan={3}>①점용의 목적 <b data-f="목적">식품접객업 옥외영업 — 이동식 테이블·의자 설치</b></td></tr>
            <tr><td colSpan={3}>②점용의 장소 및 면적 <b data-f="장소">{shop.addr} 앞 도로{roadJibun ? ` (도로 지번 ${roadJibun})` : ""}</b> · <b data-f="면적">{area !== null ? `${area}㎡` : "____ ㎡"}</b> <i>첨부 설계도면 참조</i></td></tr>
            <tr><td colSpan={2}>점용기간 <b data-f="기간">{period}</b> <i>(사장님이 바꿀 수 있어요)</i></td><td>굴착기간 <b>해당 없음 (굴착 없음)</b></td></tr>
            <tr><td colSpan={3}>점용물의 구조 <b data-f="구조">이동식 테이블·의자 — 고정 시설·구조물 없음</b></td></tr>
            <tr><td colSpan={3}>③공사의 방법 <b>해당 없음 (공사 없음)</b></td></tr>
            <tr><td colSpan={3}>공사의 시기 <b>해당 없음</b></td></tr>
            <tr><td colSpan={3}>④도로의 복구방법 <b>영업이 끝나면 테이블·의자를 치워 원래대로 둠</b></td></tr>
            <tr><td colSpan={3}><i>&nbsp;</i></td></tr>
          </tbody>
        </table>
        <p className={s.oath}>「도로법」 제61조 및 같은 법 시행령 제54조제1항에 따라 위와 같이 도로점용허가를 신청합니다.</p>
        <p className={s.date}>년 &nbsp;&nbsp;&nbsp; 월 &nbsp;&nbsp;&nbsp; 일</p>
        <p className={s.sign}>신고인 <span className={s.signBlank} /> (서명 또는 인)</p>
        <p className={s.to}><b data-f="귀하">{shop.gu ? `${shop.gu}청장` : "도로관리청"}</b> 귀하</p>
        <p className={s.foot}>첨부서류: 1. 설계도면 — 「가게 앞 참고 도면」(축척 1,200분의 1 이상 평면도, 도로 중심선에서의 거리 표시). 굴착이 없어 2.의 서류는 해당 없음. 수수료 1,000원(조례로 정한 금액).</p>
        <DocCode shopId={shop.id} area={area} name={shop.name} save />
      </article>
    </main>
  );
}
