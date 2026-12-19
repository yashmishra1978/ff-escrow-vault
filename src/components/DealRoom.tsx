'use client';
import { calculateEscrowAmounts } from '@/lib/escrowFee';

import { useEffect, useState, useCallback, useRef } from 'react';
import imageCompression from 'browser-image-compression';
import UserProfile from './UserProfile';
import OfferModal from './OfferModal';
import {
  ArrowLeft,
  ShieldCheck,
  Send,
  CheckCircle2,
  XCircle,
  RefreshCw,
  AlertTriangle,
  Lock,
  Clock,
  Tag,
  QrCode,
  Copy,
  Check,
  Upload,
  Loader2,
  Receipt,
  ExternalLink,
  Star,
  Image as ImageIcon,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Deal, Message, Profile } from '@/types/marketplace';

interface DealRoomProps {
  dealId: string;
  currentUser: Profile;
  onBack: () => void;
}

const ADMIN_UPI_ID = process.env.NEXT_PUBLIC_ADMIN_UPI_ID || 'yourupi@okaxis';

function safeProofHttpUrl(url: unknown): string {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim()) ? url.trim() : '';
}

export default function DealRoom({ dealId, currentUser, onBack }: DealRoomProps) {
  const supabase = createClient();
  const [deal, setDeal] = useState<Deal | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [counterAmount, setCounterAmount] = useState('');
  const [showCounterBox, setShowCounterBox] = useState(false);
  const [selectedProfileTarget, setSelectedProfileTarget] = useState<{ profileId?: string; username?: string } | null>(null);
  const [profileOfferTarget, setProfileOfferTarget] = useState<{ listing: any; mode: 'buy' | 'offer' } | null>(null);
  const [currentUserProfile, setCurrentUserProfile] = useState<any>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [signedProofUrls, setSignedProofUrls] = useState<Record<string, string>>({});
  const [utrNumber, setUtrNumber] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fbRating, setFbRating] = useState<number>(5);
  const [fbText, setFbText] = useState('');
  const [fbBusy, setFbBusy] = useState(false);
  const [fbNotice, setFbNotice] = useState<string | null>(null);
  const [fbDone, setFbDone] = useState(false);
  const [verifiedSsUrl, setVerifiedSsUrl] = useState<string | null>(null);
  const [ssUploading, setSsUploading] = useState(false);
  const [ssNotice, setSsNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!deal || deal.status !== 'completed' || currentUser.role !== 'admin') return;
    let active = true;
    supabase
      .from('deal_proofs')
      .select('payment_ss_url')
      .eq('deal_id', deal.id)
      .maybeSingle()
      .then(({ data }) => {
        if (active && data?.payment_ss_url) {
          setVerifiedSsUrl(String(data.payment_ss_url));
        }
      });
    return () => {
      active = false;
    };
  }, [deal?.id, deal?.status, currentUser.role, supabase]);

  const handleSubmitDealFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deal || fbBusy) return;
    setFbBusy(true);
    setFbNotice(null);
    try {
      const { error: rpcErr } = await supabase.rpc('submit_deal_feedback', {
        p_deal_id: deal.id,
        p_rating: fbRating,
        p_feedback: fbText.trim(),
      });
      if (rpcErr) throw rpcErr;
      setFbDone(true);
      setFbText('');
      setFbNotice('Thank you! Your review is now live on Verified Deals.');
      await loadDealAndMessages();
    } catch (err: unknown) {
      setFbNotice(err instanceof Error ? err.message : 'Could not submit feedback.');
    } finally {
      setFbBusy(false);
    }
  };

  const handleAttachVerifiedPaymentSs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !deal || currentUser.role !== 'admin') return;
    setSsUploading(true);
    setSsNotice(null);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.7,
        maxWidthOrHeight: 1400,
        useWebWorker: true,
      });
      const rawExt = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      const safeExt = rawExt || 'jpg';
      const filePath = `${currentUser.id}/verified-ss-${deal.id}-${Date.now()}.${safeExt}`;
      const { error: upErr } = await supabase.storage
        .from('vault-images')
        .upload(filePath, compressed, {
          upsert: false,
          contentType: compressed.type || file.type || 'image/jpeg',
        });
      if (upErr) throw upErr;

      const { data: pubData } = supabase.storage.from('vault-images').getPublicUrl(filePath);
      const publicUrl = pubData.publicUrl;

      const { error: updErr } = await supabase
        .from('deal_proofs')
        .update({ payment_ss_url: publicUrl })
        .eq('deal_id', deal.id);
      if (updErr) throw updErr;

      setVerifiedSsUrl(publicUrl);
      setSsNotice('Payment proof screenshot attached to Verified Deals!');
    } catch (err: unknown) {
      setSsNotice(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSsUploading(false);
    }
  };
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadDealAndMessages = useCallback(async () => {
    const [{ data: dealData }, { data: msgData }] = await Promise.all([
      supabase
        .from('deals')
        .select(
          '*, listing:listings(*), buyer:profiles!deals_buyer_id_fkey(id, username, avatar_url, role, created_at), seller:profiles!deals_seller_id_fkey(id, username, avatar_url, role, created_at)'
        )
        .eq('id', dealId)
        .single(),
      supabase
        .from('messages')
        .select('*')
        .eq('deal_id', dealId)
        .order('created_at', { ascending: true }),
    ]);

    if (dealData) setDeal(dealData as Deal);
    if (msgData) {
      const rows = msgData as Message[];
      const pathsToSign = Array.from(
        new Set(
          rows
            .map((row) => {
              const meta = row.offer_meta as Record<string, unknown> | null;
              return meta?.kind === 'payment_proof' && typeof meta?.screenshot_path === 'string'
                ? meta.screenshot_path.trim()
                : '';
            })
            .filter(Boolean)
        )
      );

      if (pathsToSign.length > 0) {
        const signedEntries = await Promise.all(
          pathsToSign.map(async (path) => {
            const { data: signedData } = await supabase.storage
              .from('payment-proofs')
              .createSignedUrl(path, 3600);
            return [path, signedData?.signedUrl || ''] as const;
          })
        );
        const nextMap: Record<string, string> = {};
        for (const [path, url] of signedEntries) {
          if (url) nextMap[path] = url;
        }
        setSignedProofUrls(nextMap);
      } else {
        setSignedProofUrls({});
      }

      setMessages(rows);
    }
  }, [dealId, supabase]);

  useEffect(() => {
    loadDealAndMessages();

    const channel = supabase
      .channel(`deal-room-${dealId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages', filter: `deal_id=eq.${dealId}` },
        () => loadDealAndMessages()
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'deals', filter: `id=eq.${dealId}` },
        () => loadDealAndMessages()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [dealId, loadDealAndMessages, supabase]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!deal) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400">
        Loading Escrow Deal Room...
      </div>
    );
  }

  const isBuyer = currentUser.id === deal.buyer_id;
  const isSeller = currentUser.id === deal.seller_id;
  const isAdmin = currentUser.role === 'admin';
  const senderRole: 'buyer' | 'seller' | 'admin' = isSeller
    ? 'seller'
    : isBuyer
    ? 'buyer'
    : 'admin';
  const askingPrice = deal.listing?.price || deal.offer_amount;
  const minAllowed = Math.ceil(askingPrice * 0.7);

  // Turn-based offer tracking
  const isNegotiating = deal.status === 'pending_offer' || deal.status === 'countered';
  const offerCards = messages.filter((m) => m.msg_type === 'offer_card');
  const latestOfferCard = offerCards[offerCards.length - 1];
  const lastOfferBy: 'buyer' | 'seller' = latestOfferCard
    ? latestOfferCard.sender_id === deal.seller_id || latestOfferCard.sender_role === 'seller'
      ? 'seller'
      : 'buyer'
    : deal.status === 'countered'
    ? 'seller'
    : 'buyer';

  const canRespondToOffer =
    isNegotiating && ((lastOfferBy === 'buyer' && isSeller) || (lastOfferBy === 'seller' && isBuyer));

  const isWaitingForOther =
    isNegotiating && ((lastOfferBy === 'buyer' && isBuyer) || (lastOfferBy === 'seller' && isSeller));

  // Track latest payment proof submitted in Step 1
  const paymentProofMsgs = messages.filter((m) => {
    const meta = m.offer_meta as Record<string, unknown> | null;
    return meta?.kind === 'payment_proof';
  });
  const latestProofMsg = paymentProofMsgs[paymentProofMsgs.length - 1];
  const latestProofMeta = (latestProofMsg?.offer_meta as Record<string, unknown> | null) || null;
  const proofPath = typeof latestProofMeta?.screenshot_path === 'string' ? latestProofMeta.screenshot_path.trim() : '';
  const proofUrl = (proofPath ? signedProofUrls[proofPath] : '') || safeProofHttpUrl(latestProofMeta?.screenshot_url);
  const proofUtr = typeof latestProofMeta?.utr === 'string' ? latestProofMeta.utr : '';

  const upiIntent = `upi://pay?pa=${encodeURIComponent(ADMIN_UPI_ID)}&pn=${encodeURIComponent(
    'FF Escrow Vault'
  )}&am=${deal.buyer_total}&cu=INR`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=${encodeURIComponent(
    upiIntent
  )}`;

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(ADMIN_UPI_ID);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const clean = text.trim();
    if (!clean) return;

    if (/(?:\+91[\s-]?)?[6-9]\d{9}/.test(clean) || /[^\s@]+@[^\s@]+\.[^\s@]+/.test(clean) || /whatsapp|telegram|insta|instagram|discord|gmail|email|snapchat|@\w+/i.test(clean)) {
      setError('Security Policy: Sharing phone numbers, emails, or social media contacts is strictly prohibited.');
      return;
    }

    setBusy(true);
    try {
      await supabase.from('messages').insert({
        deal_id: deal.id,
        sender_id: currentUser.id,
        sender_role: senderRole,
        msg_type: 'text',
        content: clean,
      });

      setText('');
      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'new_message', dealId: deal.id, text: clean }),
      }).catch(() => {});
      await loadDealAndMessages();
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptOffer = async () => {
    if (!canRespondToOffer) return;
    setBusy(true);
    setError('');
    try {
      await supabase
        .from('deals')
        .update({ status: 'accepted', escrow_step: 1, updated_at: new Date().toISOString() })
        .eq('id', deal.id);

      await supabase.from('messages').insert({
        deal_id: deal.id,
        sender_id: currentUser.id,
        sender_role: senderRole,
        msg_type: 'system',
        content: `${isSeller ? 'Seller' : 'Buyer'} accepted the offer of \u20B9${deal.offer_amount.toLocaleString('en-IN')}! Escrow Step 1 is active: Buyer must pay \u20B9${deal.buyer_total.toLocaleString('en-IN')} via UPI and upload payment proof.`,
      });

      setShowCounterBox(false);
      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'offer_accepted', dealId: deal.id }),
      }).catch(() => {});
      await loadDealAndMessages();
    } finally {
      setBusy(false);
    }
  };

  const handleCounterOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRespondToOffer) return;
    setError('');
    const amt = Number(counterAmount) || 0;
    if (amt < minAllowed) {
      setError(`Minimum 70% rule: Counter offer must be at least \u20B9${minAllowed.toLocaleString('en-IN')}.`);
      return;
    }

    const buyerTotal = calculateEscrowAmounts(amt ).buyerTotal;
    const sellerPayout = calculateEscrowAmounts(amt ).sellerPayout;
    const adminCommission = buyerTotal - sellerPayout;

    setBusy(true);
    try {
      await supabase
        .from('deals')
        .update({
          offer_amount: amt,
          buyer_total: buyerTotal,
          seller_payout: sellerPayout,
          admin_commission: adminCommission,
          status: 'countered',
          updated_at: new Date().toISOString(),
        })
        .eq('id', deal.id);

      await supabase.from('messages').insert({
        deal_id: deal.id,
        sender_id: currentUser.id,
        sender_role: senderRole,
        msg_type: 'offer_card',
        content: `${isSeller ? 'Seller' : 'Buyer'} sent a counter offer of \u20B9${amt.toLocaleString('en-IN')}`,
        offer_meta: {
          amount: amt,
          buyer_total: buyerTotal,
          seller_payout: sellerPayout,
          status: 'countered',
        },
      });

      setShowCounterBox(false);
      setCounterAmount('');
      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'offer_countered', dealId: deal.id }),
      }).catch(() => {});
      await loadDealAndMessages();
    } finally {
      setBusy(false);
    }
  };

  const handleUploadPaymentProof = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!proofFile) {
      setError('Please select your UPI payment screenshot first.');
      return;
    }

    setBusy(true);
    try {
      let fileToUpload: File | Blob = proofFile;
      try {
        fileToUpload = await imageCompression(proofFile, {
          maxSizeMB: 0.8,
          maxWidthOrHeight: 1440,
          useWebWorker: false,
        });
      } catch {
        fileToUpload = proofFile;
      }

      const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
      const rawMime = (fileToUpload.type || proofFile.type || 'image/jpeg').toLowerCase();
      if (!allowedMimes.has(rawMime)) {
        throw new Error('Only JPG, PNG, WebP, or GIF screenshots are allowed.');
      }
      const ext =
        rawMime === 'image/png'
          ? 'png'
          : rawMime === 'image/webp'
            ? 'webp'
            : rawMime === 'image/gif'
              ? 'gif'
              : 'jpg';

      const filePath = `${deal.id}/${Date.now()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('payment-proofs')
        .upload(filePath, fileToUpload, {
          contentType: rawMime,
          upsert: false,
        });

      if (uploadErr) throw new Error(uploadErr.message);

      const cleanUtr = utrNumber.trim();

      const { error: msgErr } = await supabase.from('messages').insert({
        deal_id: deal.id,
        sender_id: currentUser.id,
        sender_role: 'buyer',
        msg_type: 'system',
        content: `Buyer uploaded Escrow Payment Proof for \u20B9${deal.buyer_total.toLocaleString('en-IN')}${
          cleanUtr ? ` (UTR: ${cleanUtr})` : ''
        }. Awaiting Admin payment verification.`,
        offer_meta: {
          kind: 'payment_proof',
          screenshot_bucket: 'payment-proofs',
          screenshot_path: filePath,
          utr: cleanUtr,
          amount: deal.buyer_total,
        },
      });

      if (msgErr) throw new Error(msgErr.message);

      setProofFile(null);
      setUtrNumber('');
      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'new_message',
          dealId: deal.id,
          text: `Payment proof uploaded for \u20B9${deal.buyer_total}`,
        }),
      }).catch(() => {});
      await loadDealAndMessages();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to upload payment proof');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminVerifyPayment = async () => {
    if (!isAdmin) return;
    setBusy(true);
    setError('');
    try {
      await supabase
        .from('deals')
        .update({ escrow_step: 2, updated_at: new Date().toISOString() })
        .eq('id', deal.id);

      await supabase.from('messages').insert({
        deal_id: deal.id,
        sender_id: currentUser.id,
        sender_role: 'admin',
        msg_type: 'system',
        content: `✅ Escrow Payment Verified by YashMishra Official Admin! Buyer's payment is safely locked in Escrow for UID: ${deal.listing?.ff_uid || 'N/A'}. Step 2 is now UNLOCKED — Seller may securely share the account credentials here.`,
        offer_meta: { kind: 'payment_verified' },
      });

      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'escrow_step_updated', dealId: deal.id }),
      }).catch(() => {});
      await loadDealAndMessages();
    } finally {
      setBusy(false);
    }
  };

  const handleAdminRejectProof = async () => {
    if (!isAdmin) return;
    setBusy(true);
    try {
      await supabase.from('messages').insert({
        deal_id: deal.id,
        sender_id: currentUser.id,
        sender_role: 'admin',
        msg_type: 'system',
        content:
          'Admin requested a clearer payment screenshot or valid UTR reference. Buyer, please re-upload valid payment proof.',
      });
      await loadDealAndMessages();
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteDeal = async () => {
    setBusy(true);
    setError('');
    try {
      await supabase
        .from('deals')
        .update({ status: 'completed', updated_at: new Date().toISOString() })
        .eq('id', deal.id);

      if (deal.listing_id) {
        await supabase.from('listings').update({ status: 'sold' }).eq('id', deal.listing_id);
      }

      await supabase.from('messages').insert({
        deal_id: deal.id,
        sender_id: currentUser.id,
        sender_role: senderRole,
        msg_type: 'system',
        content: `🎉 Congratulations! This ID (UID: ${deal.listing?.ff_uid || 'N/A'}) is now SOLD & transfer is COMPLETED. Your 15-Day Recovery Guarantee under YashMishra Official Escrow starts today. Thank you for a safe deal!`,
        offer_meta: { kind: 'deal_completed' },
      });

      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'escrow_step_updated', dealId: deal.id }),
      }).catch(() => {});
      await loadDealAndMessages();
    } finally {
      setBusy(false);
    }
  };

  const handleCancelDeal = async () => {
    setBusy(true);
    try {
      await supabase
        .from('deals')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', deal.id);

      await supabase.from('messages').insert({
        deal_id: deal.id,
        sender_id: currentUser.id,
        sender_role: senderRole,
        msg_type: 'system',
        content: `${isSeller ? 'Seller' : isBuyer ? 'Buyer' : 'Admin'} cancelled/declined this escrow deal.`,
      });
      setShowCounterBox(false);
      await loadDealAndMessages();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-white bg-zinc-900 border border-zinc-800 px-3.5 py-2 rounded-xl"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1 rounded-full font-bold uppercase bg-amber-400/15 text-amber-400 border border-amber-400/30">
            Status: {deal.status.replace('_', ' ')}
          </span>
          <span className="px-3 py-1 rounded-full font-bold bg-zinc-900 border border-zinc-800 text-zinc-300">
            Escrow Step {deal.escrow_step} / 2
          </span>
        </div>
      </div>

      {/* DEAL HEADER & FEE BREAKDOWN */}
      <div className="bg-zinc-900/90 backdrop-blur-md border border-zinc-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs text-zinc-400">
              UID: <strong className="text-white">{deal.listing?.ff_uid}</strong> • Buyer:{' '}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedProfileTarget({ profileId: deal.buyer_id, username: deal.buyer?.username });
                }}
                className="font-bold text-amber-400 underline-offset-2 hover:underline cursor-pointer"
              >
                {deal.buyer?.username || 'Buyer'}
              </button> • Seller:{' '}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedProfileTarget({ profileId: deal.seller_id, username: deal.seller?.username });
                }}
                className="font-bold text-emerald-400 underline-offset-2 hover:underline cursor-pointer"
              >
                {deal.seller?.username || 'Seller'}
              </button>
            </p>
            <h2 className="text-lg font-bold text-white mt-0.5">{deal.listing?.title}</h2>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs space-y-0.5">
            <div className="text-zinc-400">
              Agreed Price: <strong className="text-white">{'\u20B9'}{deal.offer_amount.toLocaleString('en-IN')}</strong>
            </div>
            {(isBuyer || isAdmin) && (
              <div className="text-zinc-400">
                Buyer Total: <strong className="text-amber-400">{'\u20B9'}{deal.buyer_total.toLocaleString('en-IN')}</strong>
              </div>
            )}
            {(isSeller || isAdmin) && (
              <div className="text-zinc-400">
                Seller Payout: <strong className="text-emerald-400">{'\u20B9'}{deal.seller_payout.toLocaleString('en-IN')}</strong>
              </div>
            )}
          </div>
        </div>

        {/* TURN-BASED NEGOTIATION CONTROLS */}
        {canRespondToOffer && !latestOfferCard && (
          <div className="bg-zinc-950 border border-amber-400/40 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wide">
                <Tag className="w-4 h-4" />
                {lastOfferBy === 'buyer'
                  ? `Incoming Offer from Buyer: \u20B9${deal.offer_amount.toLocaleString('en-IN')}`
                  : `Incoming Counter Offer from Seller: \u20B9${deal.offer_amount.toLocaleString('en-IN')}`}
              </div>
              <span className="text-[11px] text-zinc-400">
                {isSeller
                  ? `Your Net Payout: \u20B9${deal.seller_payout.toLocaleString('en-IN')}`
                  : `Your Total Payable: \u20B9${deal.buyer_total.toLocaleString('en-IN')}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                disabled={busy}
                onClick={handleAcceptOffer}
                className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                {lastOfferBy === 'seller'
                  ? `Accept Counter (\u20B9${deal.offer_amount.toLocaleString('en-IN')})`
                  : `Accept Offer (\u20B9${deal.offer_amount.toLocaleString('en-IN')})`}
              </button>

              <button
                disabled={busy}
                onClick={() => setShowCounterBox((v) => !v)}
                className="bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" /> Counter Offer
              </button>

              <button
                disabled={busy}
                onClick={handleCancelDeal}
                className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1"
              >
                <XCircle className="w-3.5 h-3.5" /> Decline
              </button>
            </div>

            {showCounterBox && (
              <form onSubmit={handleCounterOffer} className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800">
                <input
                  type="number"
                  required
                  min={minAllowed}
                  placeholder={`Min \u20B9${minAllowed.toLocaleString('en-IN')}`}
                  value={counterAmount}
                  onChange={(e) => setCounterAmount(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2 text-xs text-white w-44 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl"
                >
                  Send Counter Offer
                </button>
              </form>
            )}
          </div>
        )}

        {/* WAITING STATE DURING NEGOTIATION */}
        {isWaitingForOther && (
          <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-zinc-300">
              <Clock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                {isBuyer
                  ? `Your offer of \u20B9${deal.offer_amount.toLocaleString('en-IN')} has been sent. Waiting for Seller to Accept or Counter...`
                  : `Your counter offer of \u20B9${deal.offer_amount.toLocaleString('en-IN')} has been sent. Waiting for Buyer to Accept or Counter...`}
              </span>
            </div>
            <button
              disabled={busy}
              onClick={handleCancelDeal}
              className="text-xs text-rose-400 hover:text-rose-300 font-semibold self-start sm:self-center shrink-0"
            >
              Withdraw Offer
            </button>
          </div>
        )}

        {/* ESCROW STEP 1: UPI PAYMENT + PROOF UPLOAD + ADMIN VERIFICATION */}
        {deal.status === 'accepted' && deal.escrow_step === 1 && (
          <div className="bg-zinc-950 border border-amber-400/35 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wide">
                <QrCode className="w-4 h-4" /> Step 1 of 2: Escrow UPI Payment &amp; Admin Verification
              </div>
              <span className="text-xs font-extrabold text-emerald-400">
                Escrow Amount: {'\u20B9'}{deal.buyer_total.toLocaleString('en-IN')}
              </span>
            </div>

            {/* BUYER PAYMENT VIEW */}
            {isBuyer && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 flex flex-col items-center text-center space-y-3">
                  <p className="text-xs font-semibold text-zinc-300">
                    Scan QR via GPay / PhonePe / Paytm
                  </p>
                  <div className="bg-white p-2.5 rounded-xl">
                    <img
                      src={qrImageUrl}
                      alt="Escrow UPI QR Code"
                      className="w-44 h-44 object-contain"
                    />
                  </div>
                  <div className="w-full flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs">
                    <span className="font-mono text-amber-300 truncate">{ADMIN_UPI_ID}</span>
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="text-zinc-300 hover:text-white flex items-center gap-1 font-semibold ml-2 shrink-0"
                    >
                      {copiedUpi ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Pay exact <strong className="text-white">{'\u20B9'}{deal.buyer_total.toLocaleString('en-IN')}</strong> to lock funds in Escrow.
                  </p>
                </div>

                <div className="space-y-3">
                  {proofUrl && (
                    <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 space-y-2">
                      <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                        <Receipt className="w-4 h-4" /> Payment Proof Submitted
                      </p>
                      <p className="text-[11px] text-zinc-300">
                        Waiting for Admin to verify your screenshot and unlock Step 2...
                      </p>
                      <a
                        href={proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-amber-400 underline"
                      >
                        View Uploaded Screenshot <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}

                  <form onSubmit={handleUploadPaymentProof} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        {proofUrl ? 'Re-upload Payment Screenshot' : 'Upload Payment Screenshot *'}
                      </label>
                      <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-800 hover:border-amber-400/60 rounded-xl p-4 cursor-pointer bg-zinc-900/50 transition text-center">
                        <Upload className="w-5 h-5 text-amber-400 mb-1" />
                        <span className="text-xs text-zinc-200 font-medium">
                          {proofFile ? proofFile.name : 'Click to select UPI payment screenshot'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-400 mb-1">
                        12-Digit UTR / UPI Ref No. (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 434912345678"
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={busy || !proofFile}
                      className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-zinc-950 font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-1.5"
                    >
                      {busy ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Uploading Proof...
                        </>
                      ) : (
                        'Submit Payment Proof to Admin'
                      )}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* SELLER WAITING VIEW IN STEP 1 */}
            {isSeller && !isAdmin && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 text-xs text-zinc-300 space-y-1.5">
                <p className="font-bold text-amber-300 flex items-center gap-1.5">
                  <Clock className="w-4 h-4" /> Do NOT share login credentials yet
                </p>
                <p className="text-zinc-400 leading-relaxed">
                  {proofUrl
                    ? 'Buyer has uploaded payment proof. Waiting for Admin to verify the funds and unlock Step 2.'
                    : `Waiting for Buyer to deposit \u20B9${deal.buyer_total.toLocaleString('en-IN')} into Escrow and upload payment proof.`}
                </p>
              </div>
            )}

            {/* ADMIN PAYMENT VERIFICATION BOX */}
            {isAdmin && (
              <div className="bg-zinc-900 border border-emerald-500/35 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-400 uppercase">
                    Admin Escrow Verification Control
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    Expected: {'\u20B9'}{deal.buyer_total.toLocaleString('en-IN')}
                  </span>
                </div>

                {proofUrl ? (
                  <div className="flex flex-col sm:flex-row items-start gap-4">
                    <a href={proofUrl} target="_blank" rel="noreferrer" className="shrink-0">
                      <img
                        src={proofUrl}
                        alt="Buyer Payment Proof"
                        className="w-36 h-36 object-cover rounded-xl border border-amber-400/40"
                      />
                    </a>
                    <div className="space-y-2 text-xs">
                      <p className="text-zinc-200 font-semibold">
                        Buyer submitted payment screenshot for{' '}
                        <strong className="text-emerald-400">{'\u20B9'}{deal.buyer_total.toLocaleString('en-IN')}</strong>
                      </p>
                      {proofUtr && (
                        <p className="text-zinc-400">
                          UTR / Ref ID: <strong className="text-amber-300 font-mono">{proofUtr}</strong>
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          disabled={busy}
                          onClick={handleAdminVerifyPayment}
                          className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Verify Payment &amp; Unlock Step 2
                        </button>
                        <button
                          disabled={busy}
                          onClick={handleAdminRejectProof}
                          className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold text-xs px-3.5 py-2.5 rounded-xl"
                        >
                          Request Re-upload
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-zinc-400">
                      Waiting for Buyer to upload UPI payment screenshot. (If payment was confirmed manually, you can still unlock Step 2 below.)
                    </p>
                    <button
                      disabled={busy}
                      onClick={handleAdminVerifyPayment}
                      className="bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold text-xs px-3.5 py-2 rounded-xl"
                    >
                      Manually Confirm Payment &amp; Unlock Step 2
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="pt-1 flex justify-end">
              <button
                disabled={busy}
                onClick={handleCancelDeal}
                className="text-xs text-zinc-500 hover:text-rose-400"
              >
                Cancel Deal
              </button>
            </div>
          </div>
        )}

        {/* ESCROW STEP 2: CREDENTIAL HANDOVER & BUYER VERIFICATION */}
        {deal.status === 'accepted' && deal.escrow_step === 2 && (
          <div className="bg-zinc-950 border border-emerald-500/40 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase">
              <ShieldCheck className="w-4 h-4" />
              Step 2 of 2: Escrow Payment Verified — Credential Handover &amp; Confirmation
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed">
              {isSeller
                ? 'Escrow funds are verified and locked! Share the Google / Fake Mail login credentials in the Deal Room chat below so the Buyer can verify the account.'
                : 'Escrow funds are locked. Once the Seller shares login details in chat below, log in, verify the UID & vault, update recovery security, and confirm completion.'}
            </p>
            <div className="flex flex-wrap gap-2">
              {(isBuyer || isAdmin) && (
                <button
                  disabled={busy}
                  onClick={handleCompleteDeal}
                  className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" /> Confirm Account Verified &amp; Complete Deal
                </button>
              )}
              <button
                disabled={busy}
                onClick={handleCancelDeal}
                className="bg-zinc-900 hover:bg-zinc-800 text-zinc-400 text-xs px-3.5 py-2.5 rounded-xl"
              >
                Cancel Deal
              </button>
            </div>
          </div>
        )}
      </div>

      {/* RESPONSIBILITY REMINDER */}
      <div className="bg-amber-400/10 border border-amber-400/25 rounded-xl px-4 py-2.5 text-[11px] text-amber-200 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          Escrow Safety Rule: Never share phone numbers, WhatsApp, or external payment links. Keep all verification logs inside this Deal Room.
        </span>
      </div>

      {deal.status === 'completed' && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-500 text-white tracking-wide">
              SOLD
            </span>
            <p className="text-xs sm:text-sm font-semibold text-rose-200">
              THIS ID IS NOW SOLD (UID: {deal.listing?.ff_uid || 'N/A'}) — Deal Closed & Protected by 15-Day Recovery Guarantee.
            </p>
          </div>
        </div>
      )}

      {/* LIVE CHAT MESSAGES */}
      <div className="bg-zinc-900/90 backdrop-blur-md border border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="h-80 overflow-y-auto space-y-3 pr-1">
          {messages.map((m) => {
            const isMine = m.sender_id === currentUser.id;
            const meta = (m.offer_meta as Record<string, unknown> | null) || null;

            if (m.msg_type === 'system') {
              const msgProofPath = typeof meta?.screenshot_path === 'string' ? meta.screenshot_path.trim() : '';
  const msgScreenshot = (msgProofPath ? signedProofUrls[msgProofPath] : '') || safeProofHttpUrl(meta?.screenshot_url);
              const isPaymentVerified =
                meta?.kind === 'payment_verified' ||
                m.content.includes('Escrow Payment Verified') ||
                m.content.includes('Admin verified Escrow payment');
              const isDealCompleted =
                meta?.kind === 'deal_completed' ||
                m.content.includes('15-Day Recovery Guarantee') ||
                m.content.includes('Deal COMPLETED');

              if (isPaymentVerified || isDealCompleted) {
                return (
                  <div
                    key={m.id}
                    className="my-2 rounded-2xl border border-amber-400/60 bg-gradient-to-br from-amber-500/20 via-zinc-950/95 to-yellow-500/10 p-4 text-center shadow-[0_0_24px_rgba(251,191,36,0.18)] space-y-2"
                  >
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                      {isDealCompleted
                        ? '🏆 ID SOLD • TRANSFER COMPLETED • 15-DAY RECOVERY GUARANTEE'
                        : '✅ OFFICIAL PAYMENT VERIFIED • STEP 2 UNLOCKED'}
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-amber-100 leading-relaxed">
                      {m.content}
                    </p>
                    <p className="text-[10px] font-medium text-amber-300/70 tracking-wide">
                      YashMishra Official Escrow Protection
                    </p>
                  </div>
                );
              }

              return (
                <div
                  key={m.id}
                  className="text-center text-[11px] bg-zinc-950 border border-zinc-800 text-amber-300 px-3 py-2.5 rounded-xl space-y-2"
                >
                  <p>{m.content}</p>
                  {msgScreenshot && (
                    <a
                      href={msgScreenshot}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block"
                    >
                      <img
                        src={msgScreenshot}
                        alt="Payment Proof"
                        className="max-h-36 rounded-lg border border-amber-400/40 mx-auto"
                      />
                    </a>
                  )}
                </div>
              );
            }

            if (m.msg_type === 'offer_card') {
              const amt = typeof meta?.amount === 'number' ? meta.amount : null;
              const bTotal = typeof meta?.buyer_total === 'number' ? meta.buyer_total : null;
              const sPay = typeof meta?.seller_payout === 'number' ? meta.seller_payout : null;

              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedProfileTarget({
                        profileId: m.sender_id,
                        username:
                          m.sender_id === deal.buyer_id
                            ? deal.buyer?.username
                            : m.sender_id === deal.seller_id
                            ? deal.seller?.username
                            : undefined,
                      });
                    }}
                    className="text-[10px] uppercase text-zinc-500 hover:text-amber-400 mb-0.5 px-1 text-left cursor-pointer"
                  >
                    {m.sender_role === 'admin' ? 'ADMIN' : m.sender_id === deal.seller_id ? `${deal.seller?.username || 'seller'}(seller)` : m.sender_id === deal.buyer_id ? `${deal.buyer?.username || 'buyer'}(buyer)` : m.sender_role} • Offer Card
                    {m.created_at ? ` • ${new Date(m.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })}` : ''}
                  </button>
                  <div className="max-w-[92%] sm:max-w-[70%] bg-zinc-950 border border-amber-400/40 rounded-2xl p-3.5 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                      <Tag className="w-3.5 h-3.5" />
                      <span>{m.content}</span>
                    </div>
                    {amt && (
                      <div className="text-[11px] text-zinc-400 flex flex-wrap gap-x-3 gap-y-0.5 pt-1 border-t border-zinc-800/80">
                        <span>
                          Offer: <strong className="text-white">{'\u20B9'}{amt.toLocaleString('en-IN')}</strong>
                        </span>
                        {(isBuyer || isAdmin) && bTotal && (
                          <span>
                            Buyer Total: <strong className="text-amber-300">{'\u20B9'}{bTotal.toLocaleString('en-IN')}</strong>
                          </span>
                        )}
                        {(isSeller || isAdmin) && sPay && (
                          <span>
                            Seller Payout: <strong className="text-emerald-400">{'\u20B9'}{sPay.toLocaleString('en-IN')}</strong>
                          </span>
                        )}
                      </div>
                    )}
                    {canRespondToOffer && latestOfferCard?.id === m.id && (
                      <div className="pt-2.5 mt-2 border-t border-amber-400/20 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleAcceptOffer}
                            className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {lastOfferBy === 'seller'
                              ? `Accept Counter (₹${deal.offer_amount.toLocaleString('en-IN')})`
                              : `Accept Offer (₹${deal.offer_amount.toLocaleString('en-IN')})`}
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setShowCounterBox((v) => !v)}
                            className="bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5 text-amber-400" /> Counter Offer
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={handleCancelDeal}
                            className="bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold text-xs px-3 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>

                        {showCounterBox && (
              <form onSubmit={handleCounterOffer} className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800">
                <input
                  type="number"
                  required
                  min={minAllowed}
                  placeholder={`Min \u20B9${minAllowed.toLocaleString('en-IN')}`}
                  value={counterAmount}
                  onChange={(e) => setCounterAmount(e.target.value)}
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2 text-xs text-white w-44 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs px-4 py-2 rounded-xl"
                >
                  Send Counter Offer
                </button>
              </form>
            )}
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedProfileTarget({
                        profileId: m.sender_id,
                        username:
                          m.sender_id === deal.buyer_id
                            ? deal.buyer?.username
                            : m.sender_id === deal.seller_id
                            ? deal.seller?.username
                            : undefined,
                      });
                    }}
                    className="text-[10px] uppercase text-zinc-500 hover:text-amber-400 mb-0.5 px-1 text-left cursor-pointer"
                  >
                  {m.sender_role === 'admin' ? 'ADMIN' : m.sender_id === deal.seller_id ? `${deal.seller?.username || 'seller'}(seller)` : m.sender_id === deal.buyer_id ? `${deal.buyer?.username || 'buyer'}(buyer)` : m.sender_role}
                  {m.created_at ? ` • ${new Date(m.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })}` : ''}
                </button>
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                    m.sender_role === 'admin'
                      ? 'bg-amber-400 text-zinc-950 font-bold border-2 border-amber-200 shadow-lg shadow-amber-400/30'
                      : isMine
                      ? 'bg-amber-400 text-zinc-950 font-medium'
                      : 'bg-zinc-950 border border-zinc-800 text-zinc-200'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
            {error}
          </div>
        )}

                {deal?.status === 'completed' && (() => {
          const isDealBuyer = deal.buyer_id === currentUser.id;
          const isDealSeller = deal.seller_id === currentUser.id;
          const isDealAdmin = currentUser.role === 'admin';
          const alreadyReviewed =
            fbDone ||
            messages.some((m) => {
              const meta = m.offer_meta as Record<string, unknown> | null | undefined;
              const kind = typeof meta?.kind === 'string' ? meta.kind : '';
              return (
                m.sender_id === currentUser.id &&
                (kind === 'deal_feedback' || kind === 'buyer_feedback')
              );
            });

          const quickTags = isDealBuyer
            ? ['100% Safe Deal', 'Fast Escrow', 'ID Matched Perfectly', 'Trusted Admin']
            : ['Instant Payout', 'Safe Escrow', 'Smooth Buyer', 'Trusted Admin'];

          return (
            <div className="space-y-3 pt-2 border-t border-zinc-800">
              {(isDealBuyer || isDealSeller) && (
                <div className="rounded-2xl bg-emerald-500/[0.06] border border-emerald-500/35 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-emerald-300 uppercase tracking-wide">
                        {isDealBuyer ? 'Buyer Feedback Poll' : 'Seller Feedback Poll'}
                      </p>
                      <p className="text-[11px] text-zinc-300">
                        Rate this escrow deal — your review appears on our Verified Deals vault.
                      </p>
                    </div>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300">
                      Deal Completed
                    </span>
                  </div>

                  {alreadyReviewed ? (
                    <div className="text-xs text-emerald-300 font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {fbNotice || 'Thank you! Your feedback has been added to Verified Deals.'}
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitDealFeedback} className="space-y-3">
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setFbRating(star)}
                            className="p-1 cursor-pointer transition hover:scale-110"
                            title={`${star} Star`}
                          >
                            <Star
                              className={`w-5 h-5 ${
                                star <= fbRating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-zinc-600'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="text-xs font-bold text-amber-300 ml-1">{fbRating}/5</span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {quickTags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              setFbText((prev) =>
                                prev.includes(tag)
                                  ? prev
                                  : prev.trim()
                                    ? `${prev.trim()} • ${tag}`
                                    : tag
                              )
                            }
                            className="text-[11px] px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-emerald-400 hover:text-emerald-300 transition cursor-pointer"
                          >
                            + {tag}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          maxLength={300}
                          value={fbText}
                          onChange={(e) => setFbText(e.target.value)}
                          placeholder="Write a short review (optional)..."
                          className="flex-1 bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
                        />
                        <button
                          type="submit"
                          disabled={fbBusy}
                          className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-zinc-950 font-bold text-xs cursor-pointer shrink-0"
                        >
                          {fbBusy ? 'Submitting...' : 'Submit Review'}
                        </button>
                      </div>
                      {fbNotice && <p className="text-xs text-amber-300">{fbNotice}</p>}
                    </form>
                  )}
                </div>
              )}

              {isDealAdmin && (
                <div className="rounded-2xl bg-amber-500/[0.06] border border-amber-400/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-amber-300 uppercase tracking-wide flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5" />
                      Admin: Verified Deal Payment Proof SS
                    </p>
                    <p className="text-[11px] text-zinc-300">
                      Upload a blurred/cropped payout screenshot to display on this deal's Verified Deals card (hide UTR/phone/UPI).
                    </p>
                    {ssNotice && <p className="text-xs text-emerald-300 font-semibold">{ssNotice}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {verifiedSsUrl && (
                      <a
                        href={verifiedSsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-semibold text-emerald-300 hover:border-emerald-400 inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> View SS
                      </a>
                    )}
                    <label className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer">
                      {ssUploading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      {ssUploading
                        ? 'Uploading...'
                        : verifiedSsUrl
                          ? 'Replace Payment SS'
                          : 'Attach Payment SS'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={ssUploading}
                        onChange={handleAttachVerifiedPaymentSs}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
        <form onSubmit={handleSendMessage} className="flex gap-2 pt-2 border-t border-zinc-800">
          <input
            type="text"
            placeholder="Write a message in the official Deal Room..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
      {selectedProfileTarget && (
        <div
          className="fixed inset-0 z-[999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedProfileTarget(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-zinc-950 border border-zinc-800 p-4 sm:p-6 relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-zinc-800">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                User Profile & Listed IDs
              </span>
              <button
                type="button"
                onClick={() => setSelectedProfileTarget(null)}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-zinc-900 border border-zinc-700 text-zinc-200 hover:text-white cursor-pointer"
              >
                Close
              </button>
            </div>
            <UserProfile
              profileId={selectedProfileTarget.profileId}
              username={selectedProfileTarget.username}
              isOwnProfile={false}
              currentUserId={currentUserProfile?.id || deal?.buyer_id || null}
              onSelectListingOffer={(item, mode) => {
                setSelectedProfileTarget(null);
                setProfileOfferTarget({ listing: item, mode });
              }}
            />
          </div>
        </div>
      )}
      {profileOfferTarget && currentUserProfile && (
        <OfferModal
          listing={profileOfferTarget.listing}
          buyerProfile={currentUserProfile}
          initialMode={profileOfferTarget.mode}
          onClose={() => setProfileOfferTarget(null)}
          onDealCreated={() => {
            setProfileOfferTarget(null);
            void loadDealAndMessages();
          }}
          onOpenTerms={() => setProfileOfferTarget(null)}
        />
      )}
    </div>
  );
}


