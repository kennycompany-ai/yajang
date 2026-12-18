"use client";
// 기본 체험 데이터 심기 (T-217) — 화면이 처음 열릴 때 + 「내 기록 지우기」로 다 지워졌을 때
import { useEffect } from "react";
import { CHANGE_EVENT } from "@/lib/owner-store";
import { seedIfEmpty } from "@/lib/seed";

export default function SeedClient() {
  useEffect(() => {
    seedIfEmpty();
    const on = () => { setTimeout(seedIfEmpty, 0); };
    window.addEventListener(CHANGE_EVENT, on);
    return () => window.removeEventListener(CHANGE_EVENT, on);
  }, []);
  return null;
}
