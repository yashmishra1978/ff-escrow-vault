'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

interface UserProfileProps {
  profileId?: string;
  username?: string;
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

export default function UserProfile({ profileId, username }: UserProfileProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<'uploaded' | 'sold' | 'bought'>('uploaded');

  const [viewerId, setViewerId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [targetId, setTargetId] = useState<string | null>(profileId || null);

  const [pub, setPub] = useState<PublicProfile>({ id: profileId || '' });
  const [priv, setPriv] = useState<PrivateDetails>({});

  const [uploadedIds, setUploadedIds] = useState<ListingItem[]>([]);
  const [soldIds, setSoldIds] = useState<ListingItem[]>([]);
  const [boughtIds, setBoughtIds] = useState<ListingItem[]>([]);

  const isOwner = Boolean(viewerId && targetId && viewerId === targetId);
  const canSeePrivate = isOwner || isAdmin;

  useEffect(() => {
    let active = true;

    async function loadAll() {
      setLoading(true);
      setNotice(null);
      try {
        const { data: authData } = await supabase.auth.getUser();
        const me = authData?.user ?? null;
        if (!active) return;

        setViewerId(me?.id ?? null);
        setIsAdmin((me?.email || '').toLowerCase() === ADMIN_EMAIL);

        let resolvedId = profileId || null;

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
          }
        }

        if (!resolvedId) {
          if (active) {
            setPub({
              id: '',
              username: username ? username.replace(/^@/, '') : 'User',
              full_name: username ? username.replace(/^@/, '') : 'User',
              bio: 'Is user ne abhi apni profile setup nahi ki hai.',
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

        if (active) {
          setPub(
            pubRow || {
              id: resolvedId,
              full_name: me?.id === resolvedId ? (me.user_metadata?.full_name || me.email?.split('@')[0] || 'User') : (username?.replace(/^@/, '') || 'User'),
              username: username?.replace(/^@/, '') || me?.email?.split('@')[0] || 'user',
              avatar_url: '',
              bio: '',
            }
          );
        }

        if (me && (me.id === resolvedId || (me.email || '').toLowerCase() === ADMIN_EMAIL)) {
          const { data: privRow } = await supabase
            .from('private_user_details')
            .select('email, whatsapp, phone, instagram, discord, upi_id')
            .eq('user_id', resolvedId)
            .maybeSingle();

          if (active) {
            setPriv(
              privRow || {
                email: me.id === resolvedId ? (me.email || '') : '',
                whatsapp: '',
                phone: '',
                instagram: '',
                discord: '',
                upi_id: '',
              }
            );
          }
        }

        // Load Uploaded & Sold listings safely
        const { data: sellerListings } = await supabase
          .from('listings')
          .select('id, title, price, status, created_at')
          .eq('seller_id', resolvedId)
          .order('created_at', { ascending: false });

        const allUploaded = (sellerListings as ListingItem[]) || [];
        const soldList = allUploaded.filter((x) => (x.status || '').toLowerCase() === 'sold');

        // Load Bought deals safely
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
        if (active) setNotice('Profile load karne mein issue aaya.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAll();
    return () => {
      active = false;
    };
  }, [profileId, username]);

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
      setNotice('Logo upload ho gaya. Save Changes par click karein.');
    } catch {
      setNotice('Logo upload fail hua. Storage bucket check karein.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!targetId || !isOwner) return;
    setSaving(true);
    setNotice(null);
    try {
      const { error: pubErr } = await supabase.from('public_profiles').upsert(
        {
          id: targetId,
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
          user_id: targetId,
          email: priv.email || '',
          whatsapp: priv.whatsapp || '',
          phone: priv.phone || '',
          instagram: priv.instagram || '',
          discord: priv.discord || '',
          upi_id: priv.upi_id || '',
        },
        { onConflict: 'user_id' }
      );
      if (privErr) throw privErr;

      setNotice('Profile aur contact details save ho gayi.');
      setEditing(false);
    } catch {
      setNotice('Save karne mein error aaya. Dobara try karein.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="p-6 text-sm text-zinc-300">Profile load ho rahi hai...</div>;
  }

  const totalTransactions = soldIds.length + boughtIds.length;
  const activeList = activeTab === 'uploaded' ? uploadedIds : activeTab === 'sold' ? soldIds : boughtIds;

  return (
    <div className="space-y-5 text-white">
      {/* Header */}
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
            onClick={() => setEditing((v) => !v)}
            className="px-4 py-2 rounded-lg bg-amber-400 text-black font-semibold text-sm cursor-pointer self-start sm:self-auto"
          >
            {editing ? 'Cancel Edit' : 'Edit Profile'}
          </button>
        ) : null}
      </div>

      {notice ? <div className="p-3 rounded-lg bg-zinc-900 border border-zinc-700 text-sm text-amber-300">{notice}</div> : null}

      {/* Stats Grid */}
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
          <div className="text-xs text-zinc-400">Bought IDs</div>
          <div className="text-2xl font-bold text-sky-400 mt-1">{boughtIds.length}</div>
        </div>
      </div>

      {/* Edit Form (Owner Only) */}
      {isOwner && editing ? (
        <form onSubmit={handleSave} className="space-y-4 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
          <h3 className="font-semibold text-base text-amber-400">Edit Public & Contact Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-zinc-400 space-y-1">
              <span>Full Name</span>
              <input
                type="text"
                value={pub.full_name || ''}
                onChange={(e) => setPub({ ...pub, full_name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
              />
            </label>
            <label className="text-xs text-zinc-400 space-y-1">
              <span>Username</span>
              <input
                type="text"
                value={pub.username || ''}
                onChange={(e) => setPub({ ...pub, username: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
              />
            </label>
            <label className="text-xs text-zinc-400 space-y-1 sm:col-span-2">
              <span>Bio</span>
              <textarea
                rows={2}
                value={pub.bio || ''}
                onChange={(e) => setPub({ ...pub, bio: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
              />
            </label>
            <label className="text-xs text-zinc-400 space-y-1 sm:col-span-2">
              <span>Upload Logo / Avatar</span>
              <input type="file" accept="image/*" onChange={handleAvatarUpload} className="block w-full text-xs text-zinc-300" />
            </label>
          </div>

          <div className="border-t border-zinc-800 pt-3">
            <p className="text-xs text-zinc-400 mb-2">Private Contact Details (Sirf aapko aur Admin ko dikhenge)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="email"
                placeholder="Email"
                value={priv.email || ''}
                onChange={(e) => setPriv({ ...priv, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
              />
              <input
                type="text"
                placeholder="WhatsApp Number"
                value={priv.whatsapp || ''}
                onChange={(e) => setPriv({ ...priv, whatsapp: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
              />
              <input
                type="text"
                placeholder="Phone Number"
                value={priv.phone || ''}
                onChange={(e) => setPriv({ ...priv, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
              />
              <input
                type="text"
                placeholder="UPI ID"
                value={priv.upi_id || ''}
                onChange={(e) => setPriv({ ...priv, upi_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
              />
              <input
                type="text"
                placeholder="Instagram"
                value={priv.instagram || ''}
                onChange={(e) => setPriv({ ...priv, instagram: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
              />
              <input
                type="text"
                placeholder="Discord"
                value={priv.discord || ''}
                onChange={(e) => setPriv({ ...priv, discord: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 text-white text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-emerald-500 text-black font-semibold text-sm cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      ) : null}

      {/* Private Details View (Owner & Admin Only) */}
      {canSeePrivate && !editing ? (
        <div className="p-4 rounded-xl bg-zinc-900 border border-zinc-800 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-400">
            Private Contact Details {isAdmin && !isOwner ? '(Admin View)' : '(Only visible to you & Admin)'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-zinc-300">
            <div>Email: {priv.email || 'Not set'}</div>
            <div>WhatsApp: {priv.whatsapp || 'Not set'}</div>
            <div>Phone: {priv.phone || 'Not set'}</div>
            <div>UPI: {priv.upi_id || 'Not set'}</div>
            <div>Instagram: {priv.instagram || 'Not set'}</div>
            <div>Discord: {priv.discord || 'Not set'}</div>
          </div>
        </div>
      ) : null}

      {/* IDs Tabs */}
      <div className="space-y-3">
        <div className="flex gap-2 border-b border-zinc-800 pb-2">
          {(['uploaded', 'sold', 'bought'] as const).map((tab) => (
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

        {activeList.length === 0 ? (
          <div className="text-sm text-zinc-400 py-4">Abhi koi {activeTab} ID nahi hai.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeList.map((item) => (
              <div key={item.id} className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm">{item.title || 'FF Account'}</div>
                  <div className="text-xs text-zinc-400 capitalize">{item.status || activeTab}</div>
                </div>
                {item.price ? <div className="font-bold text-emerald-400 text-sm">₹{Number(item.price).toLocaleString('en-IN')}</div> : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}