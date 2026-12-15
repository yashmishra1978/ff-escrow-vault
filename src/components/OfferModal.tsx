'use client';

import { useState } from 'react';
import { X, Shield, AlertTriangle, Loader2, ShoppingBag } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Listing, Profile } from '@/types/marketplace';

interface OfferModalProps {
  listing: Listing;
  buyerProfile: Profile;
  initialMode?: 'buy' | 'offer';
  onClose: () => void;
  onDealCreated: (dealId: string) => void;
  onOpenTerms: () => void;
}

export default function OfferModal({
  listing,
  buyerProfile,
  initialMode = 'buy',
  onClose,
  onDealCreated,
  onOpenTerms,
}: OfferModalProps) {
  const supabase = createClient();
  const isBuyNow = initialMode === 'buy';
  const minOffer = Math.ceil(listing.price * 0.7);
  const [offerAmount, setOfferAmount] = useState<string>(String(listing.price));
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const numericOffer = isBuyNow ? listing.price : Number(offerAmount) || 0;
  const isBelowMin = !isBuyNow && numericOffer < minOffer;
  const buyerFee = Math.round(numericOffer * 0.06);
  const buyerTotal = Math.round(numericOffer * 1.06);
  const sellerPayout = Math.round(numericOffer * 0.94);
  const adminCommission = buyerTotal - sellerPayout;

  const handleSubmitDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isBelowMin) {
      setError(`Minimum 70% offer rule: Your offer must be at least \u20B9${minOffer.toLocaleString('en-IN')}.`);
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Escrow Responsibility & Terms & Conditions to proceed.');
      return;
    }

    setLoading(true);
    try {
      let deal: { id: string } | null = null;

      const { data: existingDeal } = await supabase
        .from('deals')
        .select('id, status')
        .eq('listing_id', listing.id)
        .eq('buyer_id', buyerProfile.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingDeal?.id) {
        if (existingDeal.status === 'accepted') {
          onDealCreated(existingDeal.id);
          return;
        }

        const { data: updatedDeal, error: updateErr } = await supabase
          .from('deals')
          .update({
            offer_amount: numericOffer,
            buyer_total: buyerTotal,
            seller_payout: sellerPayout,
            admin_commission: adminCommission,
            status: isBuyNow ? 'accepted' : 'pending_offer',
          })
          .eq('id', existingDeal.id)
          .select('id')
          .single();

        if (updateErr) throw updateErr;
        deal = updatedDeal;
      } else {
        const { data: newDeal, error: dealErr } = await supabase
          .from('deals')
          .insert({
            listing_id: listing.id,
            buyer_id: buyerProfile.id,
            seller_id: listing.seller_id,
            offer_amount: numericOffer,
            buyer_total: buyerTotal,
            seller_payout: sellerPayout,
            admin_commission: adminCommission,
            escrow_step: 1,
            status: isBuyNow ? 'accepted' : 'pending_offer',
          })
          .select('id')
          .single();

        if (dealErr) throw dealErr;
        deal = newDeal;
      }

      if (!deal) throw new Error('Could not initiate escrow deal');

      await supabase.from('messages').insert({
        deal_id: deal.id,
        sender_id: buyerProfile.id,
        sender_role: 'buyer',
        msg_type: isBuyNow ? 'system' : 'offer_card',
        content: isBuyNow
          ? `Instant Buy locked at \u20B9${numericOffer.toLocaleString('en-IN')}! Escrow Step 1 (Account Binding Preparation) is now active.`
          : `Initial offer of \u20B9${numericOffer.toLocaleString('en-IN')} submitted`,
        offer_meta: {
          amount: numericOffer,
          buyer_total: buyerTotal,
          seller_payout: sellerPayout,
          status: isBuyNow ? 'accepted' : 'pending_offer',
        },
      });

      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: isBuyNow ? 'offer_accepted' : 'offer_created',
          dealId: deal.id,
        }),
      }).catch(() => {});

      onDealCreated(deal.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not initiate escrow deal';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-md w-full p-6 relative shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-4">
          {isBuyNow ? (
            <ShoppingBag className="w-5 h-5 text-emerald-400" />
          ) : (
            <Shield className="w-5 h-5 text-amber-400" />
          )}
          <h3 className="text-lg font-bold text-white">
            {isBuyNow ? 'Buy Account via Escrow' : 'Make Escrow Offer'}
          </h3>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 mb-4">
          <p className="text-sm font-semibold text-white truncate">{listing.title}</p>
          <div className="flex justify-between text-xs text-zinc-400 mt-1">
            <span>Asking Price: {'\u20B9'}{listing.price.toLocaleString('en-IN')}</span>
            {!isBuyNow && (
              <span className="text-amber-400 font-medium">
                Min Offer (70%): {'\u20B9'}{minOffer.toLocaleString('en-IN')}
              </span>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmitDeal} className="space-y-4">
          {!isBuyNow && (
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">
                Your Offer Amount ({'\u20B9'} INR)
              </label>
              <input
                type="number"
                required
                min={minOffer}
                value={offerAmount}
                onChange={(e) => setOfferAmount(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-base font-bold text-white focus:outline-none focus:border-amber-400"
              />
              {isBelowMin && (
                <p className="mt-1.5 text-xs text-red-400 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  70% minimum rule: Offers below {'\u20B9'}{minOffer.toLocaleString('en-IN')} are not permitted.
                </p>
              )}
            </div>
          )}

          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-2 text-xs">
            <div className="flex justify-between text-zinc-400">
              <span>{isBuyNow ? 'Fixed Asking Price' : 'Base Offer Price'}</span>
              <span className="text-white font-medium">{'\u20B9'}{numericOffer.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-zinc-400">
              <span>Buyer Escrow Protection Fee (6%)</span>
              <span className="text-amber-400">+{'\u20B9'}{buyerFee.toLocaleString('en-IN')}</span>
            </div>
            <div className="border-t border-zinc-800 pt-2 flex justify-between text-sm font-bold">
              <span className="text-zinc-200">Total Escrow Payable</span>
              <span className="text-emerald-400">{'\u20B9'}{buyerTotal.toLocaleString('en-IN')}</span>
            </div>
            <div className="text-[11px] text-zinc-500 pt-1">
              Seller receives {'\u20B9'}{sellerPayout.toLocaleString('en-IN')} net after 6% seller service fee.
            </div>
          </div>

          <label className="flex items-start gap-2 cursor-pointer text-[11px] text-zinc-300 leading-relaxed">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 accent-amber-400 w-4 h-4 shrink-0"
            />
            <span>
              I agree to trade strictly inside the official Deal Room, verify credentials promptly in Step 2, and follow the{' '}
              <button
                type="button"
                onClick={onOpenTerms}
                className="text-amber-400 underline hover:text-amber-300 font-semibold"
              >
                Terms & Responsibility Policy
              </button>
              .
            </span>
          </label>

          {error && (
            <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || isBelowMin}
            className={`w-full font-bold py-3 rounded-xl transition flex items-center justify-center gap-2 ${
              isBuyNow
                ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                : 'bg-amber-400 hover:bg-amber-300 text-zinc-950'
            } disabled:opacity-40`}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Opening Deal Room...
              </>
            ) : isBuyNow ? (
              `Confirm Buy (\u20B9${buyerTotal.toLocaleString('en-IN')}) & Enter Deal Room`
            ) : (
              'Send Offer & Open Deal Room'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}