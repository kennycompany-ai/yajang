// 문서확인번호 표시 (T-159 §8 A안) — 사장님 서류(/draft·/plan) 아래. 번호는 app 의 doccode 로 만든다(서버 저장 없음).
// 인쇄하면 매 쪽 아래에 작게 다시 찍힌다(.dc-print — position: fixed 는 인쇄 때 쪽마다 반복). QR 은 의존성 없이 못 해 번호만.
import { encodeDoc, kstDate } from "@/lib/doccode";
import SaveDoc from "./SaveDoc";

export const CHECK_HOST = "yajang.kennycompany.co.kr/check";

export default function DocCode({ shopId, area, name, save = false }: { shopId: string; area: number | null; name: string; save?: boolean }) {
  const issued = kstDate();
  const code = encodeDoc({ shopId, area: area ?? 0, issued });
  if (!code) return null;
  return (
    <>
      <div className="dc" data-testid="doccode">
        <p className="dc-l">문서확인번호</p>
        <p className="dc-code">{code}</p>
        <p className="dc-h">구청 담당자는 <b>{CHECK_HOST}</b> 에 이 번호를 넣어 이 서류의 근거를 확인합니다.</p>
        <p className="dc-h noprint"><a href={`/check/${code}`}>지금 확인 화면 열어 보기 →</a></p>
      </div>
      {save && <SaveDoc code={code} shopId={shopId} name={name} area={area} issued={issued} />}
      <div className="dc-print" aria-hidden="true">문서확인번호 {code} · 확인: {CHECK_HOST}</div>
    </>
  );
}
