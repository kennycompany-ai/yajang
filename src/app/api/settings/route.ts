import { isBasemap, saveSettings } from "@/lib/settings";

// 구청 설정 화면의 form POST → 파일 저장 → 설정 화면으로 되돌아감
export async function POST(req: Request) {
  const f = await req.formData();
  const b = f.get("basemap");
  // 상대 주소로 되돌림 — 프록시 뒤라 req.url 의 호스트가 내부 주소(localhost)로 보인다
  const back = (q: string) => new Response(null, { status: 303, headers: { Location: `/gu/settings?${q}` } });
  if (!isBasemap(b)) return back("err=1");
  await saveSettings({ basemap: b });
  return back("saved=1");
}
