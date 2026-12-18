import { isAdminRequest } from "@/lib/admin";
import { isBasemap, saveSettings } from "@/lib/settings";

/** 같은 출처 확인 — Origin(없으면 Referer)의 호스트가 요청 Host 와 다르면 거부. 둘 다 없으면 허용(기존 폼·도구 호환) */
function sameOrigin(req: Request): boolean {
  const src = req.headers.get("origin") || req.headers.get("referer");
  if (!src) return true;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try {
    return !!host && new URL(src).host === host;
  } catch {
    return false; // "null" 등 주소가 아닌 Origin
  }
}

// 관리자 화면(/admin, VPN 전용)의 form POST → 파일 저장 → 설정 화면으로 되돌아감
export async function POST(req: Request) {
  if (!isAdminRequest(req.headers)) return new Response("Not Found", { status: 404 }); // VPN 직접 접속이 아니면 저장 불가
  if (!sameOrigin(req)) return new Response("다른 사이트에서 보낸 요청은 받지 않습니다", { status: 403 });
  const f = await req.formData();
  const b = f.get("basemap");
  // 상대 주소로 되돌림 — 프록시 뒤라 req.url 의 호스트가 내부 주소(localhost)로 보인다
  const back = (q: string) => new Response(null, { status: 303, headers: { Location: `/admin?${q}` } });
  if (!isBasemap(b)) return back("err=1");
  await saveSettings({ basemap: b });
  return back("saved=1");
}
