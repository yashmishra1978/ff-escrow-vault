'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  getUserProfileBundle,
  uploadAvatarLogo,
  updatePublicProfile,
  updatePrivateDetails,
  PublicProfile,
  PrivateUserDetails,
  MarketplaceListing,
} from '../lib/profileService';

interface UserProfileProps {
  profileId: string;
}

export default function UserProfile({ profileId }: UserProfileProps) {
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [privateDetails, setPrivateDetails] = useState<PrivateUserDetails | null>(null);
  const [lists, setLists] = useState<{
    uploaded: MarketplaceListing[];
    sold: MarketplaceListing[];
    bought: MarketplaceListing[];
  }>({ uploaded: [], sold: [], bought: [] });

  const [activeTab, setActiveTab] = useState<'uploaded' | 'sold' | 'bought'>('uploaded');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    bio: '',
    avatar_url: '',
    email: '',
    phone: '',
    whatsapp: '',
    instagram: '',
    discord: '',
    city: '',
    upi_id: '',
  });

  const isOwner = Boolean(currentUserId && currentUserId === profileId);
  const canViewOrEditPrivate = Boolean(isOwner || isAdmin);

  useEffect(() => {
    async function loadData() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setCurrentUserId(user?.id ?? null);

      if (user) {
        const { data: myPriv } = await supabase
          .from('private_user_details')
          .select('role')
          .eq('id', user.id)
          .maybeSingle();
        setIsAdmin(myPriv?.role === 'admin');
      }

      const bundle = await getUserProfileBundle(profileId);
      setPublicProfile(bundle.publicProfile);
      setPrivateDetails(bundle.privateDetails);
      setLists({
        uploaded: bundle.uploaded,
        sold: bundle.sold,
        bought: bundle.bought,
      });

      setForm({
        full_name: bundle.publicProfile?.full_name || '',
        bio: bundle.publicProfile?.bio || '',
        avatar_url: bundle.publicProfile?.avatar_url || '',
        email: bundle.privateDetails?.email || user?.email || '',
        phone: bundle.privateDetails?.phone || '',
        whatsapp: bundle.privateDetails?.whatsapp || '',
        instagram: bundle.privateDetails?.instagram || '',
        discord: bundle.privateDetails?.discord || '',
        city: bundle.privateDetails?.city || '',
        upi_id: bundle.privateDetails?.upi_id || '',
      });
    }

    if (profileId) loadData();
  }, [profileId]);

  async function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !canViewOrEditPrivate) return;
    setSaving(true);
    setMessage('');
    try {
      const url = await uploadAvatarLogo(profileId, file);
      setForm((prev) => ({ ...prev, avatar_url: url }));
      await updatePublicProfile(profileId, {
        full_name: form.full_name,
        bio: form.bio,
        avatar_url: url,
      });
      setPublicProfile((prev) => (prev ? { ...prev, avatar_url: url } : prev));
      setMessage('Logo update ho gaya.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload error';
      setMessage('Logo upload mein error: ' + msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!canViewOrEditPrivate) return;
    setSaving(true);
    setMessage('');
    try {
      await updatePublicProfile(profileId, {
        full_name: form.full_name,
        bio: form.bio,
        avatar_url: form.avatar_url,
      });
      await updatePrivateDetails(profileId, {
        email: form.email,
        phone: form.phone,
        whatsapp: form.whatsapp,
        instagram: form.instagram,
        discord: form.discord,
        city: form.city,
        upi_id: form.upi_id,
      });

      setPublicProfile((prev) =>
        prev
          ? {
              ...prev,
              full_name: form.full_name,
              bio: form.bio,
              avatar_url: form.avatar_url,
            }
          : prev
      );
      setPrivateDetails((prev) => ({ ...(prev || { id: profileId }), ...form }));
      setEditing(false);
      setMessage('Profile save ho gayi.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Save error';
      setMessage('Save karne mein error: ' + msg);
    } finally {
      setSaving(false);
    }
  }

  if (!publicProfile) {
    return <div className="p-6">Profile load ho rahi hai...</div>;
  }

  const currentItems = lists[activeTab] || [];

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border rounded-xl p-5">
        <div className="flex items-center gap-4">
          <div>
            <img
              src={form.avatar_url || '/file.svg'}
              alt={publicProfile.full_name || 'User Logo'}
              className="w-20 h-20 rounded-full object-cover border"
            />
            {canViewOrEditPrivate && (
              <label className="mt-2 block text-xs cursor-pointer underline">
                {saving ? 'Uploading...' : 'Change Logo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="hidden"
                />
              </label>
            )}
          </div>
          <div>
            <h2 className="text-xl font-bold">{publicProfile.full_name || 'FF User'}</h2>
            <p className="text-sm opacity-80">{publicProfile.bio || 'Verified Escrow Member'}</p>
          </div>
        </div>

        {canViewOrEditPrivate && (
          <button
            type="button"
            onClick={() => setEditing(!editing)}
            className="px-4 py-2 rounded-lg border font-medium"
          >
            {editing ? 'Cancel' : 'Edit Profile'}
          </button>
        )}
      </div>

      {message && <div className="p-3 rounded-lg border text-sm">{message}</div>}

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="border rounded-xl p-3">
          <div className="text-2xl font-bold">{lists.uploaded.length}</div>
          <div className="text-xs opacity-75">Uploaded IDs</div>
        </div>
        <div className="border rounded-xl p-3">
          <div className="text-2xl font-bold">{lists.sold.length}</div>
          <div className="text-xs opacity-75">Sold IDs</div>
        </div>
        <div className="border rounded-xl p-3">
          <div className="text-2xl font-bold">{lists.bought.length}</div>
          <div className="text-xs opacity-75">Bought IDs</div>
        </div>
      </div>

      {canViewOrEditPrivate && !editing && privateDetails && (
        <div className="border rounded-xl p-5 space-y-2">
          <h3 className="font-semibold">
            Personal & Contact Details {isAdmin && !isOwner ? '(Admin View)' : '(Private)'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            <div><strong>Email:</strong> {privateDetails.email || '-'}</div>
            <div><strong>WhatsApp:</strong> {privateDetails.whatsapp || '-'}</div>
            <div><strong>Phone:</strong> {privateDetails.phone || '-'}</div>
            <div><strong>Instagram:</strong> {privateDetails.instagram || '-'}</div>
            <div><strong>Discord:</strong> {privateDetails.discord || '-'}</div>
            <div><strong>City:</strong> {privateDetails.city || '-'}</div>
            <div><strong>UPI ID:</strong> {privateDetails.upi_id || '-'}</div>
          </div>
        </div>
      )}

      {canViewOrEditPrivate && editing && (
        <form onSubmit={handleSave} className="border rounded-xl p-5 space-y-4">
          <h3 className="font-semibold text-lg">Edit Profile</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Display Name"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="border rounded-lg p-2"
              required
            />
            <input
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="border rounded-lg p-2"
            />
            <input
              type="text"
              placeholder="WhatsApp Number"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              className="border rounded-lg p-2"
            />
            <input
              type="text"
              placeholder="Phone Number"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="border rounded-lg p-2"
            />
            <input
              type="text"
              placeholder="Instagram Handle"
              value={form.instagram}
              onChange={(e) => setForm({ ...form, instagram: e.target.value })}
              className="border rounded-lg p-2"
            />
            <input
              type="text"
              placeholder="Discord Username"
              value={form.discord}
              onChange={(e) => setForm({ ...form, discord: e.target.value })}
              className="border rounded-lg p-2"
            />
            <input
              type="text"
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="border rounded-lg p-2"
            />
            <input
              type="text"
              placeholder="UPI ID (Payouts)"
              value={form.upi_id}
              onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
              className="border rounded-lg p-2"
            />
          </div>
          <textarea
            placeholder="Short Bio"
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            className="w-full border rounded-lg p-2"
            rows={2}
          />
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg border font-medium"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      )}

      <div className="space-y-4">
        <div className="flex gap-2 border-b pb-2">
          {(['uploaded', 'sold', 'bought'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 rounded-lg capitalize font-medium ${
                activeTab === tab ? 'border-2 font-bold' : 'border opacity-75'
              }`}
            >
              {tab} IDs ({lists[tab].length})
            </button>
          ))}
        </div>

        {currentItems.length === 0 ? (
          <p className="text-sm opacity-75">Is section mein abhi koi ID nahi hai.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentItems.map((item) => (
              <div key={item.id} className="border rounded-xl p-4 space-y-1">
                <div className="font-semibold">{item.title || `FF Account #${item.id}`}</div>
                <div className="text-sm opacity-80">Price: ₹{item.price ?? '-'}</div>
                <div className="text-xs uppercase opacity-70">Status: {item.status}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


