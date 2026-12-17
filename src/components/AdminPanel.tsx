'use client';

import { useEffect, useState, useCallback } from 'react';
import { Check, X, ShieldAlert, MessageSquare, Trash2, IndianRupee } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Deal, Listing, Profile } from '@/types/marketplace';

interface AdminPanelProps {
  adminProfile: Profile;
  onRefreshAll: () => void;
  onOpenDeal: (dealId: string) => void;
}

const isVideoUrl = (url: string) => /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(url);

export default function AdminPanel({
  adminProfile,
  onRefreshAll,
  onOpenDeal,
}: AdminPanelProps) {
  const supabase = createClient();
  const [cleaningMedia, setCleaningMedia] = useState(false);
  const [cleanupMsg, setCleanupMsg] = useState<string | null>(null);

  const handleCleanSoldMedia = async () => {
    if (!confirm('Delete extra collection photos & videos of all SOLD IDs? (Main profile thumbnail will be kept)')) return;
    setCleaningMedia(true);
    setCleanupMsg(null);
    try {
      const { data: soldRows, error: fetchErr } = await supabase
        .from('listings')
        .select('id, images')
        .eq('status', 'sold');

      if (fetchErr) throw fetchErr;

      let cleanedListings = 0;
      let removedFiles = 0;

      for (const row of soldRows || []) {
        const imgs: string[] = Array.isArray(row.images) ? row.images : [];
        if (imgs.length <= 1) continue;

        const extraUrls = imgs.slice(1);
        const storagePaths = extraUrls
          .map((u) => {
            const marker = '/vault-images/';
            const idx = u.indexOf(marker);
            return idx !== -1 ? decodeURIComponent(u.slice(idx + marker.length).split('?')[0]) : null;
          })
          .filter((p): p is string => Boolean(p));

        if (storagePaths.length > 0) {
          await supabase.storage.from('vault-images').remove(storagePaths);
          removedFiles += storagePaths.length;
        }

        await supabase.from('listings').update({ images: [imgs[0]] }).eq('id', row.id);
        cleanedListings++;
      }

      setCleanupMsg(
        cleanedListings > 0
          ? `Cleaned ${removedFiles} extra media files from ${cleanedListings} sold ID(s)!`
          : 'All sold IDs are already clean.'
      );
      onRefreshAll();
    } catch (e: unknown) {
      setCleanupMsg(e instanceof Error ? e.message : 'Cleanup failed.');
    } finally {
      setCleaningMedia(false);
    }
  };
  const [listings, setListings] = useState<Listing[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    const [listingsRes, dealsRes] = await Promise.all([
      supabase
        .from('listings')
        .select('*, seller:profiles(id, username, avatar_url, role, created_at)')
        .order('created_at', { ascending: false }),
      supabase
        .from('deals')
        .select(
          '*, listing:listings(*), buyer:profiles!deals_buyer_id_fkey(id, username, avatar_url, role, created_at), seller:profiles!deals_seller_id_fkey(id, username, avatar_url, role, created_at)'
        )
        .order('updated_at', { ascending: false }),
    ]);

    if (listingsRes.error) {
      console.error('Admin listings fetch error:', listingsRes.error);
    }
    const loadedListings = (listingsRes.data as Listing[]) || [];
    if (listingsRes.data) setListings(loadedListings);

    if (!dealsRes.error && dealsRes.data) {
      setDeals(dealsRes.data as Deal[]);
      return;
    }

    if (dealsRes.error) {
      console.error('Admin deals fetch error (joined):', dealsRes.error);
    }

    const rawDealsRes = await supabase
      .from('deals')
      .select('*')
      .order('updated_at', { ascending: false });

    if (rawDealsRes.error) {
      console.error('Admin deals fetch error (raw):', rawDealsRes.error);
      return;
    }

    const rawDeals = rawDealsRes.data || [];
    const userIds = Array.from(
      new Set(rawDeals.flatMap((d) => [d.buyer_id, d.seller_id]).filter(Boolean))
    );

    let profileMap = new Map<string, Record<string, unknown>>();
    if (userIds.length > 0) {
      const { data: profRows, error: profErr } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, role, created_at')
        .in('id', userIds);

      if (profErr) {
        console.error('Admin profiles fetch error:', profErr);
      } else if (profRows) {
        profileMap = new Map(
          profRows.map((p) => [p.id, p] as [string, Record<string, unknown>])
        );
      }
    }

    const listingMap = new Map(loadedListings.map((l) => [l.id, l]));
    const hydratedDeals = rawDeals.map((d) => ({
      ...d,
      listing: d.listing_id ? listingMap.get(d.listing_id) || undefined : undefined,
      buyer: d.buyer_id ? profileMap.get(d.buyer_id) || undefined : undefined,
      seller: d.seller_id ? profileMap.get(d.seller_id) || undefined : undefined,
    }));

    setDeals(hydratedDeals as Deal[]);
  }, [supabase]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (adminProfile.role !== 'admin') return null;

  const pendingListings = listings.filter((l) => l.status === 'pending');
  const totalEarned = deals
    .filter((d) => d.status === 'completed')
    .reduce((sum, d) => sum + d.admin_commission, 0);

  const handleListingDecision = async (listing: Listing, decision: 'approved' | 'rejected') => {
    setBusyId(listing.id);
    const reason = rejectReasons[listing.id] || 'Vault details or UID verification failed.';
    try {
      await supabase
        .from('listings')
        .update({
          status: decision,
          rejection_reason: decision === 'rejected' ? reason : null,
        })
        .eq('id', listing.id);

      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: decision === 'approved' ? 'listing_approved' : 'listing_rejected',
          listingId: listing.id,
          reason,
        }),
      }).catch(() => {});

      await loadAdminData();
      onRefreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleReliveListing = async (id: string) => {
    setBusyId(id);
    try {
      await supabase
        .from('listings')
        .update({ status: 'approved', rejection_reason: null })
        .eq('id', id);
      await loadAdminData();
      onRefreshAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteListing = async (id: string) => {
    const target = listings.find((item) => item.id === id);
    if (target && target.status !== 'rejected') {
      if (!confirm('Move this ID to Archived/Removed? (You can make it Live again anytime)')) return;
      setBusyId(id);
      try {
        await supabase
          .from('listings')
          .update({ status: 'rejected', rejection_reason: 'Archived by Admin' })
          .eq('id', id);
        await loadAdminData();
        onRefreshAll();
      } finally {
        setBusyId(null);
      }
      return;
    }

    if (!confirm('Permanently delete this archived ID from database?')) return;
    setBusyId(id);
    try {
      await supabase.from('listings').delete().eq('id', id);
      await loadAdminData();
      onRefreshAll();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-zinc-900 border border-amber-400/30 rounded-2xl p-5">
          <p className="text-xs text-zinc-400 uppercase tracking-wider">Pending Approvals</p>
          <p className="text-3xl font-extrabold text-amber-400 mt-1">{pendingListings.length}</p>
        </div>
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5">
          <p className="text-xs text-zinc-400 uppercase tracking-wider">Active / Total Deals</p>
          <p className="text-3xl font-extrabold text-white mt-1">{deals.length}</p>
        </div>
        <div className="bg-zinc-900 border border-emerald-500/30 rounded-2xl p-5">
          <p className="text-xs text-zinc-400 uppercase tracking-wider">Completed Escrow Profit</p>
          <p className="text-3xl font-extrabold text-emerald-400 mt-1 flex items-center gap-1">
            <IndianRupee className="w-6 h-6" />
            {totalEarned.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <ShieldAlert className="w-5 h-5 text-amber-400" />
          <h3 className="text-lg font-bold text-white">
            Pending ID Approval Queue ({pendingListings.length})
          </h3>
        </div>

        {pendingListings.length === 0 ? (
          <p className="text-sm text-zinc-500">No IDs are currently awaiting verification.</p>
        ) : (
          <div className="space-y-4">
            {pendingListings.map((item) => (
              <div
                key={item.id}
                className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 flex flex-col lg:flex-row justify-between gap-4"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs bg-amber-400/15 text-amber-300 px-2.5 py-0.5 rounded-full font-semibold">
                      UID: {item.ff_uid}
                    </span>
                    <span className="text-xs text-zinc-400">
                      Seller: {item.seller?.username}
                    </span>
                  </div>
                  <h4 className="font-bold text-white">{item.title}</h4>
                  <p className="text-sm text-emerald-400 font-bold">
                    Asking: {'\u20B9'}{item.price.toLocaleString('en-IN')} â€¢ Level {item.account_level}
                  </p>
                  {item.description && (
                    <p className="text-xs text-amber-300">{item.description}</p>
                  )}

                  {item.images[0] && (
                    <div className="pt-1">
                      <span className="text-[10px] font-bold uppercase text-amber-400 block mb-1">
                        Profile Media:
                      </span>
                      {isVideoUrl(item.images[0]) ? (
                        <video
                          src={item.images[0]}
                          controls
                          playsInline
                          className="w-48 h-28 object-cover rounded-lg border border-amber-400/40 bg-black"
                        />
                      ) : (
                        <a href={item.images[0]} target="_blank" rel="noreferrer">
                          <img
                            src={item.images[0]}
                            alt="Profile"
                            className="w-24 h-20 object-cover rounded-lg border border-amber-400/40"
                          />
                        </a>
                      )}
                    </div>
                  )}

                  {item.images.length > 1 && (
                    <div className="pt-1">
                      <span className="text-[10px] font-bold uppercase text-emerald-400 block mb-1">
                        Full Collection ({item.images.length - 1}):
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {item.images.slice(1).map((media, i) =>
                          isVideoUrl(media) ? (
                            <video
                              key={i}
                              src={media}
                              controls
                              playsInline
                              className="w-40 h-24 object-cover rounded-lg border border-zinc-700 bg-black"
                            />
                          ) : (
                            <a key={i} href={media} target="_blank" rel="noreferrer">
                              <img
                                src={media}
                                alt="Collection"
                                className="w-16 h-16 object-cover rounded-lg border border-zinc-700 hover:border-emerald-400"
                              />
                            </a>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-2 min-w-[230px]">
                  <input
                    type="text"
                    placeholder="Rejection reason (if rejecting)"
                    value={rejectReasons[item.id] || ''}
                    onChange={(e) =>
                      setRejectReasons((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                  <div className="flex gap-2">
                    <button
                      disabled={busyId === item.id}
                      onClick={() => handleListingDecision(item, 'approved')}
                      className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs py-2 rounded-lg flex items-center justify-center gap-1"
                    >
                      <Check className="w-4 h-4" /> Approve
                    </button>
                    <button
                      disabled={busyId === item.id}
                      onClick={() => handleListingDecision(item, 'rejected')}
                      className="flex-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 font-bold text-xs py-2 rounded-lg flex items-center justify-center gap-1"
                    >
                      <X className="w-4 h-4" /> Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 bg-zinc-900/75 border border-amber-400/20 rounded-2xl p-4">
        <div>
          <p className="text-sm font-bold text-white">Storage Optimizer (Free Tier Guard)</p>
          <p className="text-xs text-zinc-400">
            Removes extra collection photos/videos from SOLD IDs while keeping the main profile photo.
          </p>
          {cleanupMsg && <p className="text-xs text-emerald-400 font-semibold mt-1">{cleanupMsg}</p>}
        </div>
        <button
          type="button"
          onClick={handleCleanSoldMedia}
          disabled={cleaningMedia}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/35 disabled:opacity-50 transition cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          {cleaningMedia ? 'Cleaning...' : 'Clean Sold Media'}
        </button>
      </div>

      <h3 className="text-lg font-bold text-white mb-4">All Escrow Deals ({deals.length})</h3>
        {deals.length === 0 ? (
          <p className="text-sm text-zinc-500">No escrow deals have been created yet.</p>
        ) : (
          <div className="space-y-3">
            {deals.map((deal) => {
              const needsPaymentCheck = deal.status === 'accepted' && deal.escrow_step === 1;
              return (
                <div
                  key={deal.id}
                  className={`bg-zinc-950 border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    needsPaymentCheck ? 'border-amber-400/50' : 'border-zinc-800'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-zinc-800 text-amber-400">
                        {deal.status.replace('_', ' ')} â€¢ Step {deal.escrow_step}/2
                      </span>
                      {needsPaymentCheck && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          Payment Verification Step
                        </span>
                      )}
                      <span className="text-xs text-zinc-400">
                        {deal.buyer?.username} -&gt; {deal.seller?.username}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white mt-1">
                      {deal.listing?.title} (UID: {deal.listing?.ff_uid})
                    </p>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Offer: <strong className="text-white">{'\u20B9'}{deal.offer_amount.toLocaleString('en-IN')}</strong> â€¢
                      Buyer Pays: <strong className="text-amber-400">{'\u20B9'}{deal.buyer_total.toLocaleString('en-IN')}</strong> â€¢
                      Platform Fee: <strong className="text-emerald-400">{'\u20B9'}{deal.admin_commission.toLocaleString('en-IN')}</strong>
                    </p>
                  </div>

                  <button
                    onClick={() => onOpenDeal(deal.id)}
                    className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 self-start sm:self-center"
                  >
                    <MessageSquare className="w-4 h-4" />
                    {needsPaymentCheck ? 'Verify Payment & Room' : 'Open Escrow Room'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
        <h3 className="text-lg font-bold text-white mb-4">All Marketplace Listings ({listings.length})</h3>
        <div className="space-y-2">
          {listings.map((l) => (
            <div
              key={l.id}
              className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs"
            >
              <div>
                <span className="font-bold text-white">{l.title}</span>{' '}
                <span className="text-zinc-400">
                  (UID: {l.ff_uid} â€¢ {'\u20B9'}{l.price.toLocaleString('en-IN')} â€¢ {l.status.toUpperCase()})
                </span>
              </div>
              {l.status !== 'approved' && (
                <button
                  type="button"
                  disabled={busyId === l.id}
                  onClick={() => handleReliveListing(l.id)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-400/35 disabled:opacity-50 transition cursor-pointer"
                  title="Make Listing Live Again"
                >
                  Make Live
                </button>
              )}
              <button
                disabled={busyId === l.id}
                onClick={() => handleDeleteListing(l.id)}
                className="text-rose-400 hover:text-rose-300 p-1.5"
                title="Delete Listing"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

