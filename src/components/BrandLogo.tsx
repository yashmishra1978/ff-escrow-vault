'use client';

interface BrandLogoProps {
  compact?: boolean;
}

export default function BrandLogo({ compact = false }: BrandLogoProps) {
  return (
    <div className="inline-flex items-center gap-3 select-none group">
      {/* Golden-Black Free Fire Style YashMishra Crest Emblem */}
      <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
        <div className="absolute inset-0 rounded-xl bg-amber-400/20 blur-md group-hover:bg-amber-400/35 transition" />
        <svg
          viewBox="0 0 64 64"
          fill="none"
          className="w-11 h-11 relative z-10 drop-shadow-[0_2px_12px_rgba(250,204,21,0.35)]"
        >
          <defs>
            <linearGradient id="ymGoldFrame" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id="ymDarkPlate" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#18181b" />
              <stop offset="100%" stopColor="#09090b" />
            </linearGradient>
            <linearGradient id="ymTextGold" x1="14" y1="20" x2="50" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>

          {/* Angular Free Fire Esports Crest */}
          <path
            d="M32 4L56 14.5V31.5C56 46.2 45.8 57.2 32 61C18.2 57.2 8 46.2 8 31.5V14.5L32 4Z"
            fill="url(#ymDarkPlate)"
            stroke="url(#ymGoldFrame)"
            strokeWidth="3"
          />

          {/* Inner Tactical Bevel */}
          <path
            d="M32 9.5L51 18V31.2C51 43.2 42.8 52.4 32 55.6C21.2 52.4 13 43.2 13 31.2V18L32 9.5Z"
            stroke="#facc15"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />

          {/* Top Flame Accent */}
          <path
            d="M32 12.5C34.4 15.6 35.8 17.6 35.8 20.1C35.8 22.3 34.1 24 32 24C29.9 24 28.2 22.3 28.2 20.1C28.2 18.7 28.9 17.4 29.9 16.2C29.8 17.6 30.5 18.5 31.4 18.5C30.9 16.6 31.3 14.5 32 12.5Z"
            fill="url(#ymTextGold)"
          />

          {/* Bold Monogram YM */}
          <text
            x="32"
            y="41"
            textAnchor="middle"
            fill="url(#ymTextGold)"
            fontSize="18"
            fontWeight="900"
            fontStyle="italic"
            letterSpacing="0.5"
            fontFamily="Arial Black, Impact, sans-serif"
          >
            YM
          </text>
        </svg>
      </div>

      {/* Brand Wordmark */}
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
