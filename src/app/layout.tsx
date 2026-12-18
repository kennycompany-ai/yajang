import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "야장 길잡이",
  description: "우리 가게 자리, 조례상 밤 몇 시부터 옥외영업(야장)이 금지되나 — 조례 조문과 함께 알려 드립니다.",
  applicationName: "야장 길잡이",
  appleWebApp: { capable: true, title: "야장 길잡이", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f4f2ec" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <header className="top">
          <div className="bar">
            <div className="brandwrap">
              <Link href="/" className="brand">야장 길잡이</Link>
              <span className="tagline"><span className="long">서울 가게 바깥 자리, 밤 몇 시까지인지 조례 원문으로 확인</span><span className="short">가게 바깥 자리, 밤 몇 시까지? 조례 원문으로 확인</span></span>
            </div>
            <nav className="nav desk" aria-label="화면">
              <Link href="/">사장님</Link>
              <Link href="/gu">자치구</Link>
              <Link href="/gu/rules" className="sub">조례 → 규칙 변환(AI)</Link>
              <Link href="/gu?sim=1">시</Link>
            </nav>
            <details className="menu">
              <summary>메뉴</summary>
              <nav aria-label="화면">
                <Link href="/">사장님</Link>
                <Link href="/gu">자치구</Link>
                <Link href="/gu/rules" className="sub">└ 조례 → 규칙 변환(AI)</Link>
                <Link href="/gu?sim=1">시</Link>
              </nav>
            </details>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
