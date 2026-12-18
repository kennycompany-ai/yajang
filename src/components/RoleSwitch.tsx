"use client";
// 맨 위 역할 전환 「사장님 | 구청」 (T159 §10) — 누르는 즉시 그 역할 첫 화면. 로그인 없음.
// 지금 주소로 어느 쪽인지 표시만 한다(/gu·/check = 구청, 그 밖 = 사장님).
import Link from "next/link";
import { usePathname } from "next/navigation";
import InboxBell from "@/components/owner/InboxBell";

export default function RoleSwitch() {
  const path = usePathname() ?? "/";
  const gu = path.startsWith("/gu") || path.startsWith("/check");
  return (
    <div className="role-wrap">
    <InboxBell />
    {!gu && <Link href="/mine" className="mine-link" data-testid="top-mine-link">내 가게</Link>}
    <nav className="role-sw" aria-label="역할 전환" data-testid="role-switch">
      <Link href="/" prefetch className={gu ? "" : "on"} aria-current={gu ? undefined : "page"}>사장님</Link>
      <Link href="/gu" prefetch className={gu ? "on" : ""} aria-current={gu ? "page" : undefined}>구청</Link>
    </nav>
    </div>
  );
}
