'use client';

interface BrandLogoProps {
  compact?: boolean;
}

export default function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="inline-flex items-center gap-3 select-none group">
      {/* Custom Vault Shield + Locking Dial + FF Flame Emblem */}
      <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
        <div className="absolute inset-0 rounded-xl bg-amber-400/20 blur-md group-hover:bg-amber-400/35 transition" />
        <svg
          viewBox="0 0 64 64"
          fill="none"
          className="w-10 h-10 relative z-10 drop-shadow-[0_2px_10px_rgba(250,204,21,0.3)]"
        >
          <defs>
            <linearGradient id="logoShieldGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
            <linearGradient id="logoFlameGrad" x1="26" y1="20" x2="38" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>

          {/* Outer Armored Vault Shield */}
          <path
            d="M32 5L55 15.5V31C55 45.6 45.2 56.8 32 60.5C18.8 56.8 9 45.6 9 31V15.5L32 5Z"
            fill="#0c0c10"
            stroke="url(#logoShieldGrad)"
            strokeWidth="3"
          />

          {/* Inner Vault Ring */}
          <circle
            cx="32"
            cy="32"
            r="14.5"
            stroke="url(#logoShieldGrad)"
            strokeWidth="1.8"
            strokeDasharray="5 3"
            opacity="0.85"
          />

          {/* Vault Crosshair Bolts */}
          <line x1="32" y1="13" x2="32" y2="17" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
          <line x1="32" y1="47" x2="32" y2="51" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
          <line x1="13" y1="32" x2="17" y2="32" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />
          <line x1="47" y1="32" x2="51" y2="32" stroke="#facc15" strokeWidth="2" strokeLinecap="round" />

          {/* Central FF Flame Core */}
          <path
            d="M32.3 20.5C36.2 25.2 38.6 28.4 38.6 33.1C38.6 37.2 35.7 40.5 32 40.5C28.3 40.5 25.4 37.2 25.4 33.1C25.4 30.8 26.5 28.7 28.1 26.8C27.9 29.1 29.2 30.5 30.8 30.5C29.9 27.3 30.7 23.8 32.3 20.5Z"
            fill="url(#logoFlameGrad)"
          />
        </svg>
      </div>

      {/* Brand Wordmark */}
      <div className="text-left">
        <div className="flex items-center gap-1.5">
          <span className="font-black tracking-wider text-base sm:text-lg leading-none bg-gradient-to-r from-white via-amber-200 to-amber-400 bg-clip-text text-transparent">
            <span className="inline-flex items-center gap-2.5 align-middle"><span className="text-xl sm:text-2xl font-black tracking-wider bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(251,191,36,0.35)]">YashMIshra</span><span className="h-4 w-px bg-zinc-700 hidden sm:inline-block" /><span className="text-[10px] sm:text-xs font-bold tracking-[0.14em] text-amber-300 bg-amber-400/10 border border-amber-400/25 px-2 py-0.5 rounded-md uppercase">FF Escrow Vault</span></span>
          </span>
        </div>
        {!compact && (
          <span className="text-[10px] tracking-[0.14em] uppercase text-amber-400/90 font-semibold block mt-1">
            Verified IDs • 2-Step Escrow
          </span>
        )}
      </div>
    </div>
  );
}