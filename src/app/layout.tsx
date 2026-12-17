import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "야장 길잡이",
  description: "우리 가게 자리, 조례상 밤 몇 시부터 옥외영업(야장)이 금지되나 — 조례 조문과 함께 알려 드립니다.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f4f2ec" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <header className="top">
          <div className="bar">
            <Link href="/" className="brand">야장 길잡이</Link>
            <nav className="nav desk" aria-label="화면">
              <Link href="/">지도</Link>
              <Link href="/gu">구청</Link>
              <Link href="/gu/rules">다른 자치구 적용</Link>
              <Link href="/gu/settings">지도 설정</Link>
            </nav>
            <details className="menu">
              <summary>메뉴</summary>
              <nav aria-label="화면">
                <Link href="/">지도</Link>
                <Link href="/gu">구청</Link>
                <Link href="/gu/rules">다른 자치구 적용</Link>
                <Link href="/gu/settings">지도 설정</Link>
              </nav>
            </details>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
