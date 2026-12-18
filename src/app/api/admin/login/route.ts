import { adminCookieHeader, login, sameOrigin, tooMany } from "@/lib/admin";

const back = (q: string, cookie?: string) =>
  new Response(null, { status: 303, headers: { Location: `/admin${q}`, ...(cookie ? { "Set-Cookie": cookie } : {}) } });

// 관리자 로그인 form POST → 맞으면 쿠키 + /admin, 틀리면 /admin?fail=1
export async function POST(req: Request) {
  if (!sameOrigin(req.headers)) return new Response("다른 사이트에서 보낸 요청은 받지 않습니다", { status: 403 });
  if (tooMany(req.headers)) return back("?wait=1");
  const f = await req.formData();
  const v = login(String(f.get("password") ?? ""));
  if (!v) return back("?fail=1");
  return back("", adminCookieHeader(v, req.headers));
}
