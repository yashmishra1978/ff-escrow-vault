'use client';

import { useEffect, useState } from 'react';

export default function SplashIntro() {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (sessionStorage.getItem('ym_splash_seen')) {
      setVisible(false);
      return;
    }
    sessionStorage.setItem('ym_splash_seen', '1');

    const fadeTimer = setTimeout(() => setFading(true), 2500);
    const hideTimer = setTimeout(() => setVisible(false), 3200);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'radial-gradient(circle at center, #1c1917 0%, #09090b 70%)',
        opacity: fading ? 0 : 1,
        transform: fading ? 'scale(1.04)' : 'scale(1)',
        transition: 'opacity 700ms cubic-bezier(0.22, 1, 0.36, 1), transform 700ms cubic-bezier(0.22, 1, 0.36, 1)',
        pointerEvents: fading ? 'none' : 'auto',
      }}
    >
      <style>{`
        @keyframes ymLogoPop {
          0% { opacity: 0; transform: scale(0.76) translateY(10px); filter: drop-shadow(0 0 0px rgba(245,158,11,0)); }
          60% { opacity: 1; transform: scale(1.03) translateY(0); filter: drop-shadow(0 0 28px rgba(245,158,11,0.45)); }
          100% { opacity: 1; transform: scale(1) translateY(0); filter: drop-shadow(0 0 20px rgba(245,158,11,0.35)); }
        }
        @keyframes ymTextFade {
          0% { opacity: 0; transform: translateY(8px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes ymBarLoad {
          0% { width: 0%; }
          100% { width: 100%; }
        }
      `}</style>

      <img
        src="/brand-logo.png"
        alt="YashMishra Escrow"
        style={{
          width: '150px',
          height: '150px',
          objectFit: 'contain',
          borderRadius: '24px',
          animation: 'ymLogoPop 1100ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
        }}
      />

      <div
        style={{
          marginTop: '20px',
          fontSize: '12px',
          fontWeight: 700,
          letterSpacing: '0.28em',
          color: '#fbbf24',
          textTransform: 'uppercase',
          opacity: 0,
          animation: 'ymTextFade 850ms ease 500ms forwards',
        }}
      >
        OFFICIAL ESCROW VAULT
      </div>

      <div
        style={{
          marginTop: '16px',
          width: '140px',
          height: '3px',
          background: 'rgba(255, 255, 255, 0.1)',
          borderRadius: '999px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            background: 'linear-gradient(90deg, #b45309, #fbbf24, #fef3c7)',
            borderRadius: '999px',
            animation: 'ymBarLoad 2400ms cubic-bezier(0.4, 0, 0.2, 1) forwards',
          }}
        />
      </div>
    </div>
  );
}
