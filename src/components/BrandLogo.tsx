'use client';

import { useState } from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export default function BrandLogo({ compact = false }: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="inline-flex items-center gap-3 select-none group">
      <div className="relative w-12 h-12 shrink-0 flex items-center justify-center rounded-xl overflow-hidden border border-amber-400/40 bg-zinc-950 shadow-[0_0_16px_rgba(250,204,21,0.25)]">
        {!imgFailed ? (
          <img
            src="/yashmishra-logo.png"
            alt="YashMishra Logo"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
          />
        ) : (
          <span className="text-sm font-black tracking-wider text-amber-400">YM</span>
        )}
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
