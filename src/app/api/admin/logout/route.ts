import { adminCookieHeader, sameOrigin } from "@/lib/admin";

export async function POST(req: Request) {
  if (!sameOrigin(req.headers)) return new Response("다른 사이트에서 보낸 요청은 받지 않습니다", { status: 403 });
  return new Response(null, { status: 303, headers: { Location: "/admin", "Set-Cookie": adminCookieHeader("", req.headers, 0) } });
}
