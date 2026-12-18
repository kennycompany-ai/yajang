// 공무원 — 문서확인번호로 서류·근거 확인 (T-159 §8). ?code= 로 오면 /check/{code} 로 보낸다.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { normalize, pretty } from "@/lib/doccode";
import CheckForm from "./CheckForm";
import s from "./check.module.css";

export const metadata: Metadata = { title: "서류 확인 — 야장 길잡이", robots: { index: false } };

export default async function CheckPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  if (code != null && code.trim()) {
    const t = normalize(code);
    redirect(`/check/${encodeURIComponent(t.length === 12 ? pretty(t) : code.trim())}`);
  }
  return (
    <main className="wrap">
      <h1 className={s.h1}>문서확인번호로 서류 확인</h1>
      <p className={s.lead}>사장님이 정부24에 첨부하거나 창구에 가져온 점검표·신청서 초안·참고 도면의 번호를 넣으면, 신청 내용과 점검표 칸마다의 공공데이터 근거를 보여 줍니다.</p>
      <CheckForm big />
    </main>
  );
}
