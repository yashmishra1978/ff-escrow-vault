'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

export default function DownloadAppButton() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isAndroidApp =
      Boolean((window as unknown as { Capacitor?: unknown }).Capacitor) ||
      /;\s*wv\)/i.test(navigator.userAgent);
    const dismissed = sessionStorage.getItem('ym_apk_btn_closed') === '1';
    if (!isAndroidApp && !dismissed) {
      setVisible(true);
    }
  }, []);

  if (!visible || pathname?.startsWith('/deal')) return null;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '18px',
        right: '18px',
        zIndex: 9990,
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
      }}
    >
      <a
        href="/YashMishra-Escrow.apk"
        download="YashMishra-Escrow.apk"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 16px',
          borderRadius: '999px',
          background: 'linear-gradient(135deg, #18181b 0%, #09090b 100%)',
          border: '1px solid rgba(251, 191, 36, 0.55)',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55), 0 0 16px rgba(245, 158, 11, 0.2)',
          color: '#fef3c7',
          fontSize: '13px',
          fontWeight: 700,
          textDecoration: 'none',
          letterSpacing: '0.02em',
        }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fbbf24"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        <span>Download App</span>
        <span
          style={{
            fontSize: '10px',
            padding: '2px 6px',
            borderRadius: '999px',
            background: 'rgba(251, 191, 36, 0.16)',
            color: '#fbbf24',
            fontWeight: 800,
          }}
        >
          APK
        </span>
      </a>

      <button
        type="button"
        aria-label="Hide download button"
        onClick={() => {
          sessionStorage.setItem('ym_apk_btn_closed', '1');
          setVisible(false);
        }}
        style={{
          width: '28px',
          height: '28px',
          borderRadius: '999px',
          background: '#18181b',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          color: '#a1a1aa',
          fontSize: '14px',
          lineHeight: 1,
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        ×
      </button>
    </div>
  );
}
