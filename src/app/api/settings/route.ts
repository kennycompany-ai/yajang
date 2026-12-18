import { cookieOf, isAdminCookie, sameOrigin } from "@/lib/admin";
import { isBasemap, saveSettings } from "@/lib/settings";

// 관리자 화면(/admin, 로그인 필요)의 form POST → 파일 저장 → 관리자 화면으로 되돌아감
export async function POST(req: Request) {
  if (!sameOrigin(req.headers)) return new Response("다른 사이트에서 보낸 요청은 받지 않습니다", { status: 403 });
  if (!isAdminCookie(cookieOf(req.headers))) return new Response("관리자 로그인이 필요합니다", { status: 401 });
  const f = await req.formData();
  const b = f.get("basemap");
  // 상대 주소로 되돌림 — 프록시 뒤라 req.url 의 호스트가 내부 주소(localhost)로 보인다
  const back = (q: string) => new Response(null, { status: 303, headers: { Location: `/admin?${q}` } });
  if (!isBasemap(b)) return back("err=1");
  await saveSettings({ basemap: b });
  return back("saved=1");
}
