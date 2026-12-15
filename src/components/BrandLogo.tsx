'use client';

interface BrandLogoProps {
  compact?: boolean;
}

export default function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="inline-flex items-center gap-3 select-none group">
      <div className="relative w-12 h-12 shrink-0 flex items-center justify-center rounded-xl overflow-hidden border border-amber-400/50 bg-zinc-950 shadow-[0_0_16px_rgba(250,204,21,0.28)]">
        <svg
          viewBox="0 0 64 64"
          fill="none"
          aria-label="YashMishra Logo"
          className="w-11 h-11 group-hover:scale-105 transition duration-300"
        >
          <defs>
            <linearGradient id="ymGold" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
            <linearGradient id="ymSilver" x1="12" y1="34" x2="52" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#d4d4d8" />
            </linearGradient>
          </defs>
          <path
            d="M32 4L56 15V32C56 46.5 45.8 57.2 32 61C18.2 57.2 8 46.5 8 32V15L32 4Z"
            fill="#09090b"
            stroke="url(#ymGold)"
            strokeWidth="2.8"
          />
          <path
            d="M21 16H43L40 22H24L21 16Z"
            fill="url(#ymGold)"
          />
          <circle cx="26.5" cy="19" r="2.2" fill="#f97316" />
          <circle cx="37.5" cy="19" r="2.2" fill="#22d3ee" />
          <path
            d="M32 23.5C35.2 27.2 37 29.8 37 33.2C37 36.2 34.8 38.5 32 38.5C29.2 38.5 27 36.2 27 33.2C27 31.3 27.9 29.6 29.2 28.2C29.1 29.8 29.9 30.8 31 30.8C30.4 28.4 31 25.8 32 23.5Z"
            fill="url(#ymGold)"
          />
          <text
            x="32"
            y="49.5"
            textAnchor="middle"
            fill="url(#ymSilver)"
            fontSize="11.5"
            fontWeight="900"
            fontStyle="italic"
            letterSpacing="0.6"
            fontFamily="Arial Black, Impact, sans-serif"
          >
            YASH
          </text>
        </svg>
      </div>

      <div className="text-left">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-xl sm:text-2xl font-black tracking-wider bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(251,191,36,0.35)]">
            YashMishra
          </span>
          <span className="h-4 w-px bg-zinc-700 hidden sm:inline-block" />
          <span className="text-[10px] sm:text-xs font-bold tracking-[0.14em] text-amber-300 bg-amber-400/10 border border-amber-400/25 px-2 py-0.5 rounded-md uppercase">
            FF Escrow Vault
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
