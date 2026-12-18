import Link from "next/link";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, adminConfigured, isAdminCookie } from "@/lib/admin";
import { BASEMAPS, getSettings, vworldKey, type Basemap } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "관리자 · 지도 설정 — 야장 길잡이", robots: { index: false } };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; err?: string; fail?: string; wait?: string }> }) {
  const { saved, err, fail, wait } = await searchParams;
  if (!isAdminCookie((await cookies()).get(ADMIN_COOKIE)?.value)) {
    return (
      <main className="wrap">
        <h1>관리자 로그인</h1>
        {!adminConfigured() ? <p className="card">관리자 비밀번호가 설정되지 않아 관리자 기능이 닫혀 있습니다.</p> : (
          <form method="post" action="/api/admin/login" className="card">
            {fail && <p role="alert">비밀번호가 맞지 않습니다.</p>}
            {wait && <p role="alert">시도가 너무 많습니다 — 1분 뒤에 다시 해 주세요.</p>}
            <label style={{ display: "block", padding: "8px 0" }}>비밀번호 <input type="password" name="password" autoComplete="current-password" required /></label>
            <button type="submit">로그인</button>
          </form>
        )}
        <p><Link href="/">지도로 돌아가기 →</Link></p>
      </main>
    );
  }
  const s = await getSettings();
  const hasKey = !!vworldKey();
  return (
    <main className="wrap">
      <h1>관리자 · 지도 설정</h1>
      <p className="lead">지도 화면을 처음 열 때 보일 바탕지도를 고릅니다. 이용자는 지도 위 버튼으로 언제든 바꿀 수 있습니다.</p>
      {saved && <p className="card">저장했습니다.</p>}
      {err && <p className="card">저장하지 못했습니다 — 다시 골라 주세요.</p>}
      {!hasKey && <p className="card">브이월드 인증키가 아직 없어 지금은 자체 공공데이터 지도로 보입니다. 키를 넣으면 고른 지도가 바로 적용됩니다.</p>}
      <form method="post" action="/api/settings" className="card">
        {(Object.keys(BASEMAPS) as Basemap[]).map((k) => (
          <label key={k} style={{ display: "block", padding: "8px 0" }}>
            <input type="radio" name="basemap" value={k} defaultChecked={s.basemap === k} /> <b>{BASEMAPS[k].label}</b>
            <span className="muted"> — {BASEMAPS[k].note}</span>
          </label>
        ))}
        <p className="muted">브이월드가 응답하지 않으면(점검·장애) 지도는 자동으로 자체 공공데이터 지도로 바뀝니다.</p>
        <button type="submit">저장</button>
      </form>
      {s.updatedAt && <p className="muted">마지막 변경: {new Date(s.updatedAt).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" })}</p>}
      <p><Link href="/">지도 보기 →</Link></p>
      <form method="post" action="/api/admin/logout"><button type="submit">로그아웃</button></form>
    </main>
  );
}
