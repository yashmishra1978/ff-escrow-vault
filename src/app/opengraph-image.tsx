import { ImageResponse } from 'next/og';

export const alt = 'YashMishra | FF Escrow Vault — Verified Free Fire IDs & 2-Step Escrow';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '56px 64px',
          background: 'radial-gradient(circle at 20% 20%, #2a1d05 0%, #0b0b0f 55%, #050507 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
          border: '6px solid #f59e0b',
        }}
      >
        {/* Top Badge */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              background: 'rgba(245, 158, 11, 0.14)',
              border: '1.5px solid rgba(245, 158, 11, 0.5)',
              borderRadius: '999px',
              padding: '10px 24px',
              color: '#fbbf24',
              fontSize: '22px',
              fontWeight: 700,
              letterSpacing: '2px',
            }}
          >
            TRUSTED SINCE 2017 • OFFICIAL ESCROW
          </div>
          <div
            style={{
              fontSize: '22px',
              color: '#a1a1aa',
              fontWeight: 600,
            }}
          >
            ff-escrow-vault.vercel.app
          </div>
        </div>

        {/* Center Brand Title */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              fontSize: '76px',
              fontWeight: 900,
              letterSpacing: '-1px',
              color: '#fbbf24',
              lineHeight: 1.05,
            }}
          >
            YashMishra
          </div>
          <div
            style={{
              fontSize: '42px',
              fontWeight: 800,
              color: '#ffffff',
              letterSpacing: '1px',
            }}
          >
            FF ESCROW VAULT
          </div>
          <div
            style={{
              fontSize: '26px',
              color: '#d4d4d8',
              maxWidth: '900px',
              lineHeight: 1.4,
            }}
          >
            Buy & Sell Verified Free Fire Accounts with 100% Protected 2-Step Admin Escrow.
          </div>
        </div>

        {/* Bottom Feature Pills */}
        <div style={{ display: 'flex', gap: '20px' }}>
          {['Verified Rare IDs', '2-Step Admin Escrow', 'Zero-Scam Deal Room'].map((item) => (
            <div
              key={item}
              style={{
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(251, 191, 36, 0.35)',
                borderRadius: '14px',
                padding: '14px 24px',
                fontSize: '22px',
                fontWeight: 700,
                color: '#fef3c7',
              }}
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
