'use client';

import { useState } from 'react';
import imageCompression from 'browser-image-compression';
import { X, Upload, Trash2, Save, Loader2, Image as ImageIcon } from 'lucide-react';
import { useMemo as useSupabaseMemo } from 'react';
import { createClient } from '@/lib/supabase/client';

interface EditListingModalProps {
  listing: any;
  onClose: () => void;
  onSaved: () => void;
}

const MAX_VIDEO_MB = 15;
const MAX_IMAGE_MB = 6;

export default function EditListingModal({ listing, onClose, onSaved }: EditListingModalProps) {
  const supabase = useSupabaseMemo(() => createClient(), []);
  const existingImages: string[] = Array.isArray(listing.images) ? listing.images : [];
  const [title, setTitle] = useState<string>(listing.title || '');
  const [profileUrl, setProfileUrl] = useState<string>(
    existingImages[0] || listing.profile_image_url || ''
  );
  const [collectionUrls, setCollectionUrls] = useState<string[]>(
    existingImages.length > 1
      ? existingImages.slice(1)
      : Array.isArray(listing.collection_images)
      ? listing.collection_images
      : []
  );
  const [uploadingProfile, setUploadingProfile] = useState(false);
  const [uploadingCollection, setUploadingCollection] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadToVault = async (file: File, folder: string) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error('Please sign in again to upload images.');
    let fileToUpload: File | Blob = file;
    let safeExt = 'webp';
    let finalContentType = 'image/webp';
    try {
      fileToUpload = await imageCompression(file, {
        maxSizeMB: 0.25,
        maxWidthOrHeight: 1600,
        initialQuality: 0.82,
        fileType: 'image/webp',
        useWebWorker: false,
      });
    } catch {
      fileToUpload = file;
      const rawExt = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
      safeExt = rawExt || 'jpg';
      finalContentType = file.type || 'image/jpeg';
    }
    const safeFolder = folder.toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'media';
    const filePath = `${user.id}/${safeFolder}-${listing.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${safeExt}`;
    const { error: upErr } = await supabase.storage.from('vault-images').upload(filePath, fileToUpload, {
      upsert: false,
      contentType: finalContentType,
      cacheControl: '31536000',
    });
    if (upErr) throw upErr;
    const { data } = supabase.storage.from('vault-images').getPublicUrl(filePath);
    return data.publicUrl;
  };

  const handleProfileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingProfile(true);
    try {
      const url = await uploadToVault(file, 'profiles');
      setProfileUrl(url);
    } catch (err: any) {
      setError(err?.message || 'Profile photo upload failed');
    } finally {
      setUploadingProfile(false);
    }
  };

  const handleCollectionUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError(null);
    setUploadingCollection(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const url = await uploadToVault(file, 'collections');
        uploaded.push(url);
      }
      setCollectionUrls((prev) => [...prev, ...uploaded]);
    } catch (err: any) {
      setError(err?.message || 'Collection upload failed');
    } finally {
      setUploadingCollection(false);
      e.target.value = '';
    }
  };

  const removeCollectionImage = (index: number) => {
    setCollectionUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    if (!title.trim()) {
      setError('Caption / Title cannot be empty.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const mergedImages = [profileUrl, ...collectionUrls].filter(Boolean);
      const payload: Record<string, any> = {
        title: title.trim(),
        images: mergedImages,
      };

      const { data: updatedRows, error: updateErr } = await supabase
        .from('listings')
        .update(payload)
        .eq('id', listing.id)
        .select('id');

      if (!updateErr && (!updatedRows || updatedRows.length === 0)) {
        throw new Error('Permission denied (RLS): Please run the update policy in Supabase.');
      }

      if (updateErr) throw updateErr;
      onSaved();
    } catch (err: any) {
      setError(err?.message || 'Failed to update listing');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#0e0e13] border border-amber-400/30 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-2xl space-y-5 my-4 sm:my-8">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div>
            <h3 className="text-lg font-extrabold text-white">Edit Uploaded ID</h3>
            <p className="text-xs text-zinc-400">UID: {listing.ff_uid}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Caption / Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            placeholder="Enter ID caption or title..."
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Profile Screenshot
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-400/15 text-amber-300 border border-amber-400/30 hover:bg-amber-400/25 cursor-pointer">
              {uploadingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {uploadingProfile ? 'Uploading...' : 'Replace Profile Photo'}
              <input type="file" accept="image/*" onChange={handleProfileUpload} className="hidden" disabled={uploadingProfile} />
            </label>
          </div>
          {profileUrl ? (
            <img
              src={profileUrl}
              alt="Profile Preview"
              className="w-full h-44 object-cover rounded-2xl border border-zinc-800"
            />
          ) : (
            <div className="h-32 rounded-2xl border border-dashed border-zinc-800 flex items-center justify-center text-xs text-zinc-500">
              No profile photo uploaded
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" /> Collection Images ({collectionUrls.length})
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 cursor-pointer">
              {uploadingCollection ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {uploadingCollection ? 'Uploading...' : 'Add Collection Photos'}
              <input type="file" accept="image/*" multiple onChange={handleCollectionUpload} className="hidden" disabled={uploadingCollection} />
            </label>
          </div>

          {collectionUrls.length === 0 ? (
            <div className="h-24 rounded-2xl border border-dashed border-zinc-800 flex items-center justify-center text-xs text-zinc-500">
              No collection images yet
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-52 overflow-y-auto pr-1">
              {collectionUrls.map((url, idx) => (
                <div key={idx} className="relative group rounded-xl overflow-hidden border border-zinc-800 aspect-video bg-zinc-950">
                  <img src={url} alt={`Collection ${idx + 1}`} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeCollectionImage(idx)}
                    className="absolute top-1 right-1 p-1 rounded-lg bg-black/80 text-rose-400 hover:bg-rose-600 hover:text-white transition"
                    title="Remove image"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || uploadingProfile || uploadingCollection}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-extrabold bg-gradient-to-r from-amber-400 to-yellow-500 text-zinc-950 hover:brightness-110 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

