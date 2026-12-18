"use client";
// 문서확인번호를 「이 브라우저에서 만든 서류」(yj.v1.docs)에 남긴다 — 구청 화면이 이 목록을 보여 준다 (T159 §10)
import { useEffect } from "react";
import { addDoc } from "@/lib/owner-store";

export default function SaveDoc({ code, shopId, name, area, issued }: { code: string; shopId: string; name: string; area: number | null; issued: string }) {
  useEffect(() => { addDoc({ code, shopId, name, area: area ?? undefined, issued }); }, [code, shopId, name, area, issued]);
  return null;
}
