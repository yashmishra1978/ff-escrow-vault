'use client';
import EditListingModal from './EditListingModal';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface UserProfileProps {
  onSelectListingOffer?: (item: any, mode: 'buy' | 'offer') => void;
  currentUserId?: string | null;
  profileId?: string;
  username?: string;
  isOwnProfile?: boolean;
}

interface PublicProfile {
  id: string;
  full_name?: string | null;
  username?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
}

interface PrivateDetails {
  email?: string | null;
  whatsapp?: string | null;
  phone?: string | null;
  instagram?: string | null;
  discord?: string | null;
  upi_id?: string | null;
}

interface ListingItem {
  id: string;
  title?: string | null;
  price?: number | null;
  status?: string | null;
  created_at?: string | null;
}

const ADMIN_EMAIL = 'yashmishrabolte@gmail.com';

export default function UserProfile({ profileId, username, isOwnProfile = false, onSelectListingOffer, currentUserId }: UserProfileProps) {
  const supabase = React.useMemo(() => createClient(), []);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [galleryItem, setGalleryItem] = useState<any | null>(null);
  const [editItem, setEditItem] = useState<any | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<'uploaded' | 'sold' | 'purchased' | 'details'>(
    isOwnProfile ? 'details' : 'uploaded'
  );

  const [viewerId, setViewerId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [targetId, setTargetId] = useState<string | null>(profileId || null);

  const [pub, setPub] = useState<PublicProfile>({ id: profileId || '' });
  const [priv, setPriv] = useState<PrivateDetails>({});

  const [uploadedIds, setUploadedIds] = useState<ListingItem[]>([]);
  const [soldIds, setSoldIds] = useState<ListingItem[]>([]);
  const [boughtIds, setBoughtIds] = useState<ListingItem[]>([]);

  const isOwner = Boolean(isOwnProfile || (viewerId && targetId && viewerId === targetId));
  const canSeePrivate = isOwner || isAdmin;

  useEffect(() => {
    let active = true;

    async function loadAll() {
      setLoading(true);
      setNotice(null);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        let me = sessionData?.session?.user ?? null;
        if (!me) {
          const { data: authData } = await supabase.auth.getUser();
          me = authData?.user ?? null;
        }
        if (!active) return;

        setViewerId(me?.id ?? null);
        const adminCheck = (me?.email || '').toLowerCase() === ADMIN_EMAIL;
        setIsAdmin(adminCheck);

        let resolvedId = profileId || (isOwnProfile ? me?.id || null : null);

        if (!resolvedId && username) {
          const cleanName = username.replace(/^@/, '').trim();
          const { data: byUser } = await supabase
            .from('public_profiles')
            .select('id, full_name, username, avatar_url, bio')
            .or(`username.ilike.${cleanName},full_name.ilike.${cleanName}`)
            .limit(1)
            .maybeSingle();

          if (byUser?.id) {
            resolvedId = byUser.id;
          } else {
            const { data: byMainProfile } = await supabase
              .from('profiles')
              .select('id')
              .or(`username.ilike.${cleanName},username.ilike.@${cleanName}`)
              .limit(1)
              .maybeSingle();
            if (byMainProfile?.id) {
              resolvedId = byMainProfile.id;
            }
          }
        }

        if (!resolvedId) {
          if (active) {
            const fallbackName = username ? username.replace(/^@/, '') : 'User';
            setPub({
              id: '',
              username: fallbackName,
              full_name: fallbackName,
              bio: 'This user has not set up their profile yet.',
            });
            setTargetId(null);
          }
          return;
        }

        setTargetId(resolvedId);

        const { data: pubRow } = await supabase
          .from('public_profiles')
          .select('id, full_name, username, avatar_url, bio')
          .eq('id', resolvedId)
          .maybeSingle();

        const cleanPropName = username ? username.replace(/^@/, '') : '';
        const emailPrefix = me?.id === resolvedId ? (me.email?.split('@')[0] || '') : '';

        if (active) {
          setPub(
            pubRow || {
              id: resolvedId,
              full_name: cleanPropName || me?.user_metadata?.full_name || emailPrefix || 'User',
              username: cleanPropName || emailPrefix || 'user',
              avatar_url: '',
              bio: '',
            }
          );
        }

        if (isOwnProfile || (me && (me.id === resolvedId || adminCheck))) {
          const { data: privRow } = await supabase
            .from('private_user_details')
            .select('email, whatsapp, phone, instagram, discord, upi_id')
            .eq('id', resolvedId)
            .maybeSingle();

          if (active) {
            setPriv(
              privRow || {
                email: me?.id === resolvedId ? (me.email || '') : '',
                whatsapp: '',
                phone: '',
                instagram: '',
                discord: '',
                upi_id: '',
              }
            );
          }
        }

        let allUploaded: ListingItem[] = [];
        const { data: bySeller, error: sellerErr } = await supabase
          .from('listings')
          .select('*')
          .eq('seller_id', resolvedId)
          .order('created_at', { ascending: false });

        if (!sellerErr && bySeller && bySeller.length > 0) {
          allUploaded = bySeller as ListingItem[];
        } else {
          const { data: byUser } = await supabase
            .from('listings')
            .select('*')
            .eq('user_id', resolvedId)
            .order('created_at', { ascending: false });
          allUploaded = (byUser as ListingItem[]) || (bySeller as ListingItem[]) || [];
        }

        const soldList = allUploaded.filter((x) =>
          ['sold', 'completed', 'closed'].includes((x.status || '').toLowerCase())
        );

        const { data: buyerDeals } = await supabase
          .from('deals')
          .select('id, status, created_at')
          .eq('buyer_id', resolvedId)
          .order('created_at', { ascending: false });

        const boughtList: ListingItem[] = ((buyerDeals as Array<{ id: string; status?: string; created_at?: string }>) || []).map((d) => ({
          id: d.id,
          title: `Deal #${d.id.slice(0, 8)}`,
          status: d.status || 'completed',
          created_at: d.created_at,
        }));

        if (active) {
          setUploadedIds(allUploaded);
          setSoldIds(soldList);
          setBoughtIds(boughtList);
        }
      } catch {
        if (active) setNotice('Failed to load profile.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAll();
    return () => {
      active = false;
    };
  }, [profileId, username, isOwnProfile, refreshKey]);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !targetId) return;
    setSaving(true);
    setNotice(null);
    try {
      const ext = file.name.split('.').pop() || 'png';
      const filePath = `${targetId}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('avatars').upload(filePath, file, { upsert: true });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from('avatars').getPublicUrl(filePath);
      setPub((prev) => ({ ...prev, avatar_url: urlData.publicUrl }));
      setNotice('Logo uploaded. Click Save Details to apply.');
    } catch {
      setNotice('Logo upload failed. Check the storage bucket.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const saveId = targetId || viewerId;
    if (!saveId || !isOwner) return;
    setSaving(true);
    setNotice(null);
    try {
      const { error: pubErr } = await supabase.from('public_profiles').upsert(
        {
          id: saveId,
          full_name: pub.full_name || '',
          username: pub.username || '',
          avatar_url: pub.avatar_url || '',
          bio: pub.bio || '',
        },
        { onConflict: 'id' }
      );
      if (pubErr) throw pubErr;

      const { error: privErr } = await supabase.from('private_user_details').upsert(
        {
          id: saveId,
          email: priv.email || '',
          whatsapp: priv.whatsapp || '',
          phone: priv.phone || '',
          instagram: priv.instagram || '',
          discord: priv.discord || '',
          upi_id: priv.upi_id || '',
        },
        { onConflict: 'id' }
      );
      if (privErr) throw privErr;

      const cleanUser = (pub.username || '').trim();
      const profilePatch: Record<string, string> = {};
      if (cleanUser) {
        profilePatch.username = cleanUser.startsWith('@') ? cleanUser : `@${cleanUser}`;
      }
      if (pub.avatar_url) {
        profilePatch.avatar_url = pub.avatar_url;
      }
      if (Object.keys(profilePatch).length > 0) {
        const { error: mainProfErr } = await supabase
          .from('profiles')
          .update(profilePatch)
          .eq('id', saveId);
        if (mainProfErr) throw mainProfErr;
      }

      setNotice('User details saved.');
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || 'Failed to save details. Please try again.'; setNotice('Save error: ' + msg);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="p-6 text-sm text-zinc-300">Loading profile...</div>;
  }

  const totalTransactions = soldIds.length + boughtIds.length;
  const activeList = activeTab === 'uploaded' ? uploadedIds : activeTab === 'sold' ? soldIds : boughtIds;

  return (
    <div className="space-y-5 text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <div className="flex items-center gap-4">
          {pub.avatar_url ? (
            <img src={pub.avatar_url} alt="Avatar" className="w-16 h-16 rounded-full object-cover border border-amber-400" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xl font-bold text-amber-400">
              {(pub.full_name || pub.username || 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="text-xl font-bold">{pub.full_name || pub.username || 'User'}</h2>
            {pub.username ? <p className="text-sm text-amber-400">@{pub.username}</p> : null}
            {pub.bio ? <p className="text-sm text-zinc-400 mt-1">{pub.bio}</p> : null}
          </div>
        </div>

        {isOwner ? (
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className="px-4 py-2 rounded-lg bg-amber-400 text-black font-semibold text-sm cursor-pointer self-start sm:self-auto"
          >
            User Details (Optional)
          </button>
        ) : null}
      </div>

      {notice ? <div className="p-3 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-amber-300">{notice}</div> : null}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
          <div className="text-xs text-zinc-400">Total Transactions</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{totalTransactions}</div>
        </div>
        <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
          <div className="text-xs text-zinc-400">Uploaded IDs</div>
          <div className="text-2xl font-bold mt-1">{uploadedIds.length}</div>
        </div>
        <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
          <div className="text-xs text-zinc-400">Sold IDs</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{soldIds.length}</div>
        </div>
        <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
          <div className="text-xs text-zinc-400">Purchased IDs</div>
          <div className="text-2xl font-bold text-sky-400 mt-1">{boughtIds.length}</div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-2">
          {canSeePrivate ? (
            <button
              type="button"
              onClick={() => setActiveTab('details')}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium cursor-pointer ${
                activeTab === 'details' ? 'bg-amber-400 text-black' : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
              }`}
            >
              User Details (Optional)
            </button>
          ) : null}
          {(['uploaded', 'sold', 'purchased'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize cursor-pointer ${
                activeTab === tab ? 'bg-amber-400 text-black' : 'bg-zinc-900 text-zinc-300 border border-zinc-800'
              }`}
            >
              {tab} ({tab === 'uploaded' ? uploadedIds.length : tab === 'sold' ? soldIds.length : boughtIds.length})
            </button>
          ))}
        </div>

        {activeTab === 'details' && canSeePrivate ? (
          isOwner ? (
            <form onSubmit={handleSave} className="space-y-4 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
              <div>
                <h3 className="font-semibold text-base text-amber-400">User Details (Optional)</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  All fields are optional. Fill in as much or as little as you want.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs text-zinc-400 space-y-1">
                  <span>Full Name (Optional)</span>
                  <input
                    type="text"
                    placeholder="Enter your name"
                    value={pub.full_name || ''}
                    onChange={(e) => setPub({ ...pub, full_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
                  />
                </label>
                <label className="text-xs text-zinc-400 space-y-1">
                  <span>Username (Optional)</span>
                  <input
                    type="text"
                    placeholder="Username"
                    value={pub.username || ''}
                    onChange={(e) => setPub({ ...pub, username: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
                  />
                </label>
                <label className="text-xs text-zinc-400 space-y-1 sm:col-span-2">
                  <span>Bio (Optional)</span>
                  <textarea
                    rows={2}
                    placeholder="Write a short bio about yourself..."
                    value={pub.bio || ''}
                    onChange={(e) => setPub({ ...pub, bio: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
                  />
                </label>
                <label className="text-xs text-zinc-400 space-y-1 sm:col-span-2">
                  <span>Profile Logo / Photo (Optional)</span>
                  <input type="file" accept="image/*" onChange={handleAvatarUpload} className="block w-full text-xs text-zinc-300" />
                </label>
              </div>

              <div className="border-t border-zinc-800 pt-3">
                <p className="text-xs text-zinc-400 mb-2">
                  Private Contact Details (Optional — Sirf aapko aur Admin ko dikhenge)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="email"
                    placeholder="Email (Optional)"
                    value={priv.email || ''}
                    onChange={(e) => setPriv({ ...priv, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
                  />
                  <input
                    type="text"
                    placeholder="WhatsApp Number (Optional)"
                    value={priv.whatsapp || ''}
                    onChange={(e) => setPriv({ ...priv, whatsapp: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Phone Number (Optional)"
                    value={priv.phone || ''}
                    onChange={(e) => setPriv({ ...priv, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
                  />
                  <input
                    type="text"
                    placeholder="UPI ID (Optional)"
                    value={priv.upi_id || ''}
                    onChange={(e) => setPriv({ ...priv, upi_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Instagram (Optional)"
                    value={priv.instagram || ''}
                    onChange={(e) => setPriv({ ...priv, instagram: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-black font-semibold text-sm cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Details'}
              </button>
            </form>
          ) : (
            <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wide text-amber-400">
                Private Contact Details (Admin View)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-zinc-300">
                <div>Email: {priv.email || 'Not set'}</div>
                <div>WhatsApp: {priv.whatsapp || 'Not set'}</div>
                <div>Phone: {priv.phone || 'Not set'}</div>
                <div>UPI: {priv.upi_id || 'Not set'}</div>
                <div>Instagram: {priv.instagram || 'Not set'}</div>
              </div>
            </div>
          )
        ) : activeList.length === 0 ? (
          <div className="text-sm text-zinc-400 py-4">No {activeTab} IDs yet.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeList.map((item: any) => {
              const ownerId = item.seller_id || item.user_id || item.owner_id;
              const isOwnItem = Boolean(currentUserId && ownerId && currentUserId === ownerId);
              const priceVal = Number(item.price || 0);
              const minOffer = Math.ceil(priceVal * 0.7);
              const images: string[] = Array.isArray(item.images) ? item.images : [];
              const coverMedia = images[0] || '';
              const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(coverMedia);
              const loginBadge = typeof item.description === 'string' && item.description.includes('|')
                ? item.description.split('|')[0].trim()
                : (item.login_type || '');
              const handleLabel = pub.username ? '@' + pub.username.replace(/^@/, '') : '';

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-zinc-900/95 border border-zinc-800 overflow-hidden flex flex-col justify-between shadow-lg hover:border-zinc-700 transition"
                >
                  <div
                    onClick={() => {
                      if (images.length > 0) {
                        setGalleryItem(item);
                        setGalleryIdx(0);
                      }
                    }}
                    className="relative h-44 bg-zinc-950 overflow-hidden cursor-pointer group"
                  >
                    {coverMedia ? (
                      isVideo ? (
                        <video
                          src={coverMedia}
                          muted
                          playsInline
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      ) : (
                        <img
                          src={coverMedia}
                          alt={item.title || 'FF Account'}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      )
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                        No Preview Media
                      </div>
                    )}

                    {item.account_level ? (
                      <span className="absolute top-3 left-3 bg-black/80 backdrop-blur-sm text-amber-400 text-[11px] font-bold px-2.5 py-1 rounded-lg border border-amber-400/20">
                        Lv. {item.account_level} • PROFILE
                      </span>
                    ) : null}

                    {images.length > 0 ? (
                      <span className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-sm text-emerald-400 text-[11px] font-bold px-2.5 py-1 rounded-lg border border-emerald-400/30">
                        Profile + Collection ({images.length})
                      </span>
                    ) : null}
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span>UID: {item.ff_uid || item.id?.slice(0, 9)}</span>
                        <span>{handleLabel}</span>
                      </div>

                      <h4 className="font-extrabold text-sm text-white uppercase leading-snug line-clamp-2">
                        {item.title || 'FF Account'}
                      </h4>

                      {loginBadge ? (
                        <div>
                          <span className="inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-amber-400/10 text-amber-300 border border-amber-400/25">
                            {loginBadge.toLowerCase().startsWith('login:') ? loginBadge : 'Login: ' + loginBadge}
                          </span>
                        </div>
                      ) : null}
                    </div>

                    <div className="pt-2 border-t border-zinc-800/90 space-y-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-black text-emerald-400">
                          ₹{priceVal.toLocaleString('en-IN')}
                        </span>
                        <span className="text-[11px] text-zinc-500">
                          Min Offer ₹{minOffer.toLocaleString('en-IN')}
                        </span>
                      </div>

                      {onSelectListingOffer && !isOwnItem && priceVal > 0 && !['sold', 'completed'].includes((item.status || '').toLowerCase()) ? (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectListingOffer(item, 'buy')}
                            className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs py-2.5 px-3 rounded-xl transition cursor-pointer shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                          >
                            Buy Now
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectListingOffer(item, 'offer')}
                            className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs py-2.5 px-3 rounded-xl transition cursor-pointer"
                          >
                            Make Offer
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {(isOwnProfile || isOwnItem) && item.status !== 'sold' && (
                            <button
                              type="button"
                              onClick={() => setEditItem(item)}
                              className="w-full bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/40 font-bold text-xs py-2 px-3 rounded-xl transition cursor-pointer"
                            >
                              Edit Caption / Photos
                            </button>
                          )}
                          <div className="text-[11px] text-zinc-400 capitalize bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-center">
                          Status: {item.status || activeTab}
                        </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {galleryItem && Array.isArray(galleryItem.images) && galleryItem.images.length > 0 && (
        <div
          className="fixed inset-0 z-[1050] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setGalleryItem(null)}
        >
          <div
            className="max-w-3xl w-full bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-white">
                {galleryItem.title} ({galleryIdx + 1}/{galleryItem.images.length})
              </div>
              <button
                type="button"
                onClick={() => setGalleryItem(null)}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-zinc-900 border border-zinc-700 text-zinc-200 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="relative bg-black rounded-xl overflow-hidden flex items-center justify-center max-h-[65vh]">
              {/\.(mp4|webm|mov)(\?|$)/i.test(galleryItem.images[galleryIdx]) ? (
                <video src={galleryItem.images[galleryIdx]} controls autoPlay className="max-h-[65vh] w-auto" />
              ) : (
                <img src={galleryItem.images[galleryIdx]} alt="Account media" className="max-h-[65vh] w-auto object-contain" />
              )}
            </div>
            {galleryItem.images.length > 1 && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setGalleryIdx((prev) => (prev - 1 + galleryItem.images.length) % galleryItem.images.length)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-zinc-900 border border-zinc-700 text-white cursor-pointer"
                >
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() => setGalleryIdx((prev) => (prev + 1) % galleryItem.images.length)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-zinc-900 border border-zinc-700 text-white cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    
      {editItem && (
        <EditListingModal
          listing={editItem}
          onClose={() => setEditItem(null)}
          onSaved={() => {
            setEditItem(null);
            setRefreshKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}
