// 내 가게 신고서 초안 — 식품위생법 시행규칙 별지 제41호서식(식품 영업신고사항 변경신고서) 모양의 인쇄 화면.
// 앱이 아는 것(상호·소재지·영업의 종류·인허가 면적·입력한 바깥 면적)만 채우고, 성명·생년월일·주소·전화·신고번호는 빈칸.
// 서버로 보내거나 저장하지 않는다 — 바깥 면적은 주소창 값(GET)으로만 다시 그린다.
import DocCode from "@/components/DocCode";
import AutoPrint from "@/components/AutoPrint";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { parseArea } from "@/lib/area";
import { findShop } from "@/lib/shop-index";
import { byId } from "@/lib/shops";
import PrintButton from "./PrintButton";
import s from "./page.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "신고서 초안 — 야장 길잡이", robots: { index: false } };

const fmt = (n: number) => String(Math.round(n * 100) / 100);

/** 인허가 등록 면적 — 0 초과 99,999 이하 숫자만 */
function parseFa(raw: string | undefined | null): number | null {
  if (!raw || !/^\d+(\.\d{1,2})?$/.test(raw.trim())) return null;
  const n = Number(raw);
  return n > 0 && n <= 99999 ? n : null;
}

export default async function DraftPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ fa?: string; out?: string; print?: string }> }) {
  const { id: rawId } = await params;
  const sp = await searchParams;
  const id = decodeURIComponent(rawId);
  const shop = await findShop(id);
  if (!shop) notFound();

  const fa = parseFa(sp.fa) ?? parseFa(byId.get(id)?.site_area ?? null);
  const out = parseArea(sp.out ?? "");
  const outBad = !!sp.out && out === null;
  const office = shop.gu ? `서울특별시 ${shop.gu}청장` : "구청장";

  return (
    <main className={s.page}>
      {sp.print === "1" && <AutoPrint />}
      <div className={s.tools}>
        <p className={s.back}><Link href="/">← 지도로 돌아가기</Link></p>
        <h1 className={s.h1}>{shop.name} — 영업장 면적 변경신고서 초안</h1>
        <p className={s.lead}>바깥 자리를 영업장에 넣을 때 내는 서식(식품위생법 시행규칙 별지 제41호)에 앱이 아는 값만 미리 채웠습니다. 성명·생년월일·주소·전화번호·신고번호는 직접 적으세요.</p>
        <form className={s.areaForm} method="get">
          {fa !== null && <input type="hidden" name="fa" value={fmt(fa)} />}
          <label>바깥 자리 면적 <input name="out" type="text" inputMode="decimal" autoComplete="off" defaultValue={sp.out ?? ""} aria-describedby="out-hint" />㎡</label>
          <button type="submit">초안에 넣기</button>
          <PrintButton className={s.print} />
          <span id="out-hint" className={outBad ? s.bad : s.hint}>{outBad ? "0보다 크고 999 이하인 숫자(㎡)를 넣어 주세요" : "넣지 않으면 바깥 면적 칸은 비워 둡니다"}</span>
        </form>
      </div>

      <article className={s.sheet} aria-label="식품 영업신고사항 변경신고서 초안">
        <div className={s.stamp} role="note">초안 — 제출 전 본인 확인</div>
        <p className={s.lawline}>■ 식품위생법 시행규칙 [별지 제41호서식] &lt;개정 2026. 9. 1.&gt;</p>
        <h2 className={s.title}>식품 영업신고사항 변경신고서</h2>
        <p className={s.small}>※ 뒤쪽의 구비서류와 유의사항을 읽고 작성하시기 바랍니다. <span className={s.right}>(앞쪽)</span></p>

        <table className={s.form}>
          <colgroup><col style={{ width: "17%" }} /><col style={{ width: "33%" }} /><col style={{ width: "17%" }} /><col style={{ width: "33%" }} /></colgroup>
          <tbody>
            <tr className={s.gray}><td>접수번호</td><td>접수일</td><td>발급일</td><td>처리기간 즉시</td></tr>
            <tr><th rowSpan={2}>신고인</th><td className={s.blank} data-f="성명"><i>성명</i></td><td colSpan={2} className={s.blank}><i>생년월일(법인등록번호)</i></td></tr>
            <tr><td className={s.blank}><i>주소</i></td><td colSpan={2} className={s.blank}><i>전화번호</i></td></tr>
            <tr><th rowSpan={2}>변경대상</th><td colSpan={3}><i>영업소 명칭 또는 상호명</i><b data-f="상호">{shop.name}</b></td></tr>
            <tr><td><i>영업의 종류</i><b data-f="업태">{shop.kind}</b></td><td colSpan={2} className={s.blank}><i>신고번호</i></td></tr>
          </tbody>
        </table>

        <table className={s.form}>
          <colgroup><col style={{ width: "22%" }} /><col style={{ width: "39%" }} /><col style={{ width: "39%" }} /></colgroup>
          <thead><tr><th>변경사항</th><th>변경 전</th><th>변경 후</th></tr></thead>
          <tbody>
            <tr><th>영업자<br /><small>(법인은 대표자)</small></th><td /><td /></tr>
            <tr><th>영업소 명칭(상호)</th><td /><td /></tr>
            <tr><th>영업소 소재지</th><td colSpan={2}><small className={s.ref}>변경 없음 · 현재 소재지</small> <b data-f="소재지">{shop.addr}</b></td></tr>
            <tr>
              <th>영업장 면적</th>
              <td data-f="변경전">
                <div>건물 내부 장소 [ <b>{fa !== null ? fmt(fa) : ""}</b> ㎡]</div>
                <div>건물 외부 장소 [ <b /> ㎡]</div>
              </td>
              <td data-f="변경후">
                <div>건물 내부 장소 [ <b>{fa !== null ? fmt(fa) : ""}</b> ㎡]</div>
                <div>건물 외부 장소 [ <b>{out !== null ? fmt(out) : ""}</b> ㎡]</div>
              </td>
            </tr>
            <tr><th>시설 등</th><td /><td /></tr>
          </tbody>
        </table>

        <div className={s.reason}>
          <span className={s.label}>변 경 사 유</span>
          <p data-f="사유">영업장과 맞닿은 바깥 장소{out !== null ? `(${fmt(out)}㎡)` : ""}를 영업장으로 쓰기 위한 영업장 면적 변경 (식품위생법 시행령 제26조제4호)</p>
        </div>

        <p className={s.oath}>「식품위생법」 제37조제4항 및 같은 법 시행규칙 제43조제1항에 따라 위와 같이 신고합니다.</p>
        <p className={s.date}>년 &nbsp;&nbsp;&nbsp; 월 &nbsp;&nbsp;&nbsp; 일</p>
        <p className={s.sign}>신고인 <span className={s.signBlank} /> (서명 또는 인)</p>
        <p className={s.to}><b data-f="귀하">{office}</b> 귀하</p>

        <DocCode shopId={shop.id} area={out} name={shop.name} save />
        <p className={s.foot}>인허가에 등록된 면적은 서울 열린데이터광장 일반·휴게음식점 인허가 값으로, 실제 신고 면적과 다를 수 있습니다. 「건물 내부 장소」 칸은 그 값을 옮긴 것입니다.</p>
      </article>

      <section className={s.after} aria-label="함께 낼 것">
        <h2 className={s.h2}>함께 낼 것 · 알아 둘 것 (서식 뒤쪽 요약)</h2>
        <ul>
          <li><b>바깥 장소를 쓸 정당한 권한이 있음을 증명하는 서류</b> — 가게 땅이면 임대차·사용 승낙서 등, 도로면 구청 도로점용 허가</li>
          <li>토지이용계획확인서는 담당 공무원이 확인합니다(행정정보 공동이용에 동의하지 않으면 직접 제출)</li>
          <li>바꾼 날부터 7일 안에 신고 · 수수료 9,300원(전자민원 8,300원)</li>
          <li>조례상 옥외영업 금지 시간은 이 신고와 별개로 지켜야 합니다 — 지도 확인서 ①을 보세요</li>
        </ul>
        <p className={s.note}>서식 원본: 국가법령정보센터 식품위생법 시행규칙 별지 제41호서식(2026. 9. 1. 개정). 이 화면은 작성을 돕는 초안이며 제출 서류가 아닙니다.</p>
      </section>
    </main>
  );
}
