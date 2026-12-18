"use client";
// PWA (T159 §12) — 서비스워커 등록 · 「앱으로 설치」 버튼(beforeinstallprompt) · 아이폰 「홈 화면에 추가」 안내 · 화면 안 알림.
// 설치됐거나 앱으로 열렸으면(display-mode: standalone) 설치 안내를 숨긴다.
import { useEffect, useState } from "react";
import { INPAGE_EVENT, registerSW, type InPage } from "@/lib/notify";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const IOS_KEY = "yj.ui.iosHint"; // 「내 기록 지우기」(yj.v1.*) 와 따로

export default function PwaClient() {
  const [bip, setBip] = useState<BIP | null>(null);
  const [ios, setIos] = useState(false);
  const [toast, setToast] = useState<InPage | null>(null);

  useEffect(() => {
    void registerSW();
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
    // 모바일(터치 + 좁은 화면)에서만 우리 버튼 — PC 크롬은 주소창 설치 아이콘을 쓴다
    const mobile = window.matchMedia("(pointer: coarse) and (max-width: 768px)").matches;
    const onBip = (e: Event) => { if (!mobile || standalone) return; e.preventDefault(); setBip(e as BIP); };
    const onInstalled = () => setBip(null);
    window.addEventListener("beforeinstallprompt", onBip);
    window.addEventListener("appinstalled", onInstalled);
    const ua = navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
    let dismissed = false;
    try { dismissed = localStorage.getItem(IOS_KEY) === "1"; } catch { /* 저장 막힘 */ }
    if (isIos && mobile && !standalone && !dismissed) setIos(true);
    const onNote = (e: Event) => setToast((e as CustomEvent<InPage>).detail);
    window.addEventListener(INPAGE_EVENT, onNote);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBip);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener(INPAGE_EVENT, onNote);
    };
  }, []);

  return (
    <>
      {bip && (
        <div className="pwa-bar" data-testid="pwa-install">
          <button type="button" onClick={async () => { await bip.prompt(); await bip.userChoice.catch(() => null); setBip(null); }}>
            📲 앱으로 설치
          </button>
          <span>홈 화면에서 바로 열려요</span>
        </div>
      )}
      {ios && (
        <div className="pwa-ios" data-testid="pwa-ios" role="note">
          <p><b>홈 화면에 추가하면 앱처럼 열려요</b></p>
          <ol>
            <li>아래 <b>공유 버튼</b> <span className="pwa-share" aria-label="공유 버튼">□↑</span> 누르기</li>
            <li><b>「홈 화면에 추가」</b> 누르기</li>
          </ol>
          <button type="button" onClick={() => { setIos(false); try { localStorage.setItem(IOS_KEY, "1"); } catch { /* 저장 막힘 */ } }}>닫기</button>
        </div>
      )}
      {toast && (
        <div className="pwa-toast" role="alert" data-testid="inpage-notice">
          <p className="t">{toast.title}</p>
          <p>{toast.body}</p>
          <button type="button" onClick={() => setToast(null)}>확인</button>
        </div>
      )}
    </>
  );
}
