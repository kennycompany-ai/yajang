"use client";
// ?print=1 로 열면 화면이 뜬 뒤 인쇄(PDF 저장) 창을 연다 (T-199-③ 「PDF 받기」)
import { useEffect } from "react";
export default function AutoPrint() {
  useEffect(() => { const t = setTimeout(() => window.print(), 600); return () => clearTimeout(t); }, []);
  return null;
}
