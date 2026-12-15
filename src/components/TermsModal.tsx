'use client';

import { X, ShieldCheck, Scale, AlertTriangle, CheckCircle2, Lock } from 'lucide-react';

interface TermsModalProps {
  onClose: () => void;
}

export default function TermsModal({ onClose }: TermsModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 sm:p-8 relative shadow-2xl space-y-6">
        <button
          onClick={onClose}
          aria-label="Close Terms and Conditions"
          className="sticky top-0 float-right bg-zinc-800 hover:bg-zinc-700 text-zinc-200 p-2 rounded-xl"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-400/10 border border-amber-400/30">
            <Scale className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">
              Terms & Conditions and User Responsibility
            </h2>
            <p className="text-xs text-zinc-400">
              Mandatory Escrow Guidelines • Effective for All Buyers & Sellers
            </p>
          </div>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-2 text-xs text-zinc-300 leading-relaxed">
          <h3 className="text-sm font-bold text-amber-400 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> 1. Platform Role & Escrow Scope
          </h3>
          <p>
            <span className="inline-flex items-center gap-2.5 align-middle"><span className="text-xl sm:text-2xl font-black tracking-wider bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-500 bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(251,191,36,0.35)]">YashMIshra</span><span className="h-4 w-px bg-zinc-700 hidden sm:inline-block" /><span className="text-[10px] sm:text-xs font-bold tracking-[0.14em] text-amber-300 bg-amber-400/10 border border-amber-400/25 px-2 py-0.5 rounded-md uppercase">FF Escrow Vault</span></span> acts strictly as a structured middleman facilitator connecting Free Fire account sellers and buyers. Every listing undergoes manual visual review before publication, and deals follow a documented 2-Step Binding Escrow workflow inside the official Deal Room.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-2 text-zinc-300">
            <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> 2. Seller Responsibilities
            </h3>
            <ul className="list-disc pl-4 space-y-1.5 text-zinc-400">
              <li>You confirm you are the rightful owner of the listed Free Fire UID and linked login (Google or Fake Mail).</li>
              <li>The account must be clean, unbanned, and free from third-party recovery links or active hacks/scripts.</li>
              <li>During Escrow Step 1 & 2, you must cooperate promptly to remove old recovery details and hand over full access.</li>
              <li>Attempting to reclaim an account after payout release results in permanent ban and legal reporting.</li>
            </ul>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-2 text-zinc-300">
            <h3 className="text-sm font-bold text-amber-400 flex items-center gap-1.5">
              <Lock className="w-4 h-4" /> 3. Buyer Responsibilities
            </h3>
            <ul className="list-disc pl-4 space-y-1.5 text-zinc-400">
              <li>Inspect all Profile and Collection screenshots/videos carefully before submitting an offer.</li>
              <li>Offers must meet or exceed 70% of the seller's asking price; lowball spam is restricted.</li>
              <li>Upon receiving login credentials in Step 2, immediately verify the UID, change passwords, and update recovery security.</li>
              <li>Once you confirm receipt and mark the deal complete, escrow funds are released to the seller and the sale is final.</li>
            </ul>
          </div>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-2 text-xs text-zinc-300">
          <h3 className="text-sm font-bold text-white">4. Pricing, Minimum Offer & Service Fees</h3>
          <ul className="list-disc pl-4 space-y-1.5 text-zinc-400">
            <li><strong className="text-zinc-200">70% Minimum Offer Rule:</strong> Buyers cannot submit or counter an offer below 70% of the listed price.</li>
            <li><strong className="text-zinc-200">Buyer Escrow Fee (6%):</strong> Added on top of the agreed offer amount to cover verification and escrow handling.</li>
            <li><strong className="text-zinc-200">Seller Service Fee (6%):</strong> Deducted from the agreed offer amount upon successful deal completion.</li>
          </ul>
        </div>

        <div className="bg-rose-500/10 border border-rose-500/30 rounded-xl p-4 space-y-2 text-xs text-rose-200">
          <h3 className="text-sm font-bold text-rose-300 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" /> 5. Zero Off-Platform Trading Policy
          </h3>
          <p className="text-rose-200/90 leading-relaxed">
            Sharing phone numbers, WhatsApp links, Telegram handles, or external payment QR codes in listings or Deal Room chat is strictly prohibited. Any trade conducted outside the official Deal Room is at your own personal risk and receives no escrow support.
          </p>
        </div>

        <div className="border-t border-zinc-800 pt-4 text-[11px] text-zinc-500 leading-relaxed">
          <strong className="text-zinc-400">Disclaimer:</strong> FF Escrow Vault is an independent community marketplace and is not affiliated with, endorsed by, or sponsored by Garena International or Free Fire. Users are responsible for complying with applicable game and local digital guidelines.
        </div>

        <button
          onClick={onClose}
          className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs py-3 rounded-xl transition"
        >
          I Understand & Close
        </button>
      </div>
    </div>
  );
}