// ②·③·④ 본문 자리 (T-199) — web 컴포넌트(src/components/steps/Step2Plan·Step3Permit·Step4Report)가 병합되면 그쪽으로 바꾼다.
// 그 전까지는 기존 화면(참고 도면 /plan · 신청서 초안 /draft)으로 가는 임시 본문.
import Link from "next/link";
import { ownerStyles as o, Icon } from "@/components/owner";
import { DoneCheck } from "./ApplyFrame";
import s from "./apply.module.css";

const enc = encodeURIComponent;

export function Step2Plan({ shopId }: { shopId: string }) {
  return (
    <div className={s.card} data-slot="step2">
      <p className={s.big}>가게 앞을 줄자로 재서 테이블 놓을 자리를 그려요. 다 그리면 도면 PDF를 받아 두세요.</p>
      <Link className={`${o.btn} ${o.primary}`} href={`/shop/${enc(shopId)}/plan`}><Icon name="print" />가게 앞 참고 도면 그리기</Link>
      <DoneCheck shopId={shopId} k="plan" label="도면 받았어요" />
    </div>
  );
}

export function Step4Report({ shopId }: { shopId: string }) {
  return (
    <div className={s.card} data-slot="step4">
      <p className={s.big}>바깥 자리를 넣어 가게 넓이가 바뀐 것을 신고해요. 신청서 초안에 면적이 채워져 있어요.</p>
      <Link className={`${o.btn} ${o.primary}`} href={`/shop/${enc(shopId)}/draft`}><Icon name="doc" />신청서 초안 만들기 (별지 제41호)</Link>
      <DoneCheck shopId={shopId} k="report" label="신고했어요" />
    </div>
  );
}
