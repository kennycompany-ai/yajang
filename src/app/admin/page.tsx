import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { isPublicRequest } from "@/lib/admin";
import { BASEMAPS, getSettings, vworldKey, type Basemap } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "관리자 · 지도 설정 — 야장 길잡이", robots: { index: false } };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; err?: string }> }) {
  if (isPublicRequest(await headers())) notFound(); // 공개 도메인에선 없는 페이지 (VPN 전용)
  const { saved, err } = await searchParams;
  const s = await getSettings();
  const hasKey = !!vworldKey();
  return (
    <main className="wrap">
      <h1>관리자 · 지도 설정</h1>
      <p className="muted">이 화면은 VPN(내부망)에서만 열립니다. 공개 주소에서는 보이지 않습니다.</p>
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
      <p><Link href="/map">지도 보기 →</Link></p>
    </main>
  );
}
