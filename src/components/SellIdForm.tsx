'use client';

import { getEscrowFeeRate } from '@/lib/escrowFee';
import { useState } from 'react';
import imageCompression from 'browser-image-compression';
import {
  Upload,
  ShieldCheck,
  Loader2,
  X,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  UserCheck,
  Layers,
  AlertCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Profile } from '@/types/marketplace';

interface SellIdFormProps {
  userProfile: Profile;
  onSuccess: () => void;
  onOpenTerms: () => void;
  onBackgroundStart?: () => void;
  onBackgroundStatus?: (state: { status: 'uploading' | 'done' | 'error'; text: string }) => void;
}

const MAX_COLLECTION_FILES = 14;
const MAX_VIDEO_MB = 15;
const MAX_IMAGE_MB = 6;

export default function SellIdForm({ userProfile, onSuccess, onOpenTerms, onBackgroundStart, onBackgroundStatus }: SellIdFormProps) {
  const supabase = createClient();
  const [ffUid, setFfUid] = useState('');
  const [title, setTitle] = useState('');
  const [accountLevel, setAccountLevel] = useState('65');
  const [price, setPrice] = useState('');
  const [loginType, setLoginType] = useState<'Google' | 'Fake Mail'>('Google');
  const [profileFile, setProfileFile] = useState<File | null>(null);
  const [collectionFiles, setCollectionFiles] = useState<File[]>([]);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const numericPrice = Math.max(0, Number(price) || 0);
  const sellerFee = Math.round(numericPrice * getEscrowFeeRate(numericPrice));
  const netPayout = Math.max(0, numericPrice - sellerFee);
  const minOfferAllowed = Math.ceil(numericPrice * 0.7);

  const validateFile = (file: File): boolean => {
    if (file.type.startsWith('video/') && file.size > MAX_VIDEO_MB * 1024 * 1024) {
      setError(`Video "${file.name}" exceeds ${MAX_VIDEO_MB}MB. Please upload a smaller video.`);
      return false;
    }
    if (file.type.startsWith('image/') && file.size > MAX_IMAGE_MB * 1024 * 1024) {
      setError(`Photo "${file.name}" exceeds ${MAX_IMAGE_MB}MB. Please upload a smaller image.`);
      return false;
    }
    return true;
  };

  const handleProfileFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (validateFile(file)) {
      setProfileFile(file);
    }
    e.target.value = '';
  };

  const handleCollectionChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    setError('');
    const incoming = Array.from(e.target.files);
    const valid: File[] = [];

    for (const file of incoming) {
      if (validateFile(file)) {
        valid.push(file);
      }
    }

    setCollectionFiles((prev) => [...prev, ...valid].slice(0, MAX_COLLECTION_FILES));
    e.target.value = '';
  };

  const removeCollectionFile = (index: number) => {
    setCollectionFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const uploadSingleMedia = async (currentFile: File, indexTag: string): Promise<string> => {
    const isVideo = currentFile.type.startsWith('video/');

    const uploadWithRetry = async (
      filePath: string,
      payload: File | Blob,
      contentType: string
    ) => {
      let lastErr: unknown = null;
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const { error: uploadError } = await supabase.storage
            .from('vault-images')
            .upload(filePath, payload, {
              contentType,
              cacheControl: '31536000',
              upsert: true,
            });
          if (!uploadError) return;
          lastErr = uploadError;
        } catch (err) {
          lastErr = err;
        }
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, attempt * 800));
        }
      }
      const msg =
        lastErr && typeof lastErr === 'object' && 'message' in lastErr
          ? String((lastErr as { message: unknown }).message)
          : 'Network error during upload';
      throw new Error(msg);
    };

    if (isVideo) {
      const rawExt = currentFile.name.split('.').pop()?.toLowerCase() || 'mp4';
      const safeExt = ['mp4', 'webm', 'mov', 'm4v', 'ogg'].includes(rawExt) ? rawExt : 'mp4';
      const filePath = `${userProfile.id}/${Date.now()}-${indexTag}.${safeExt}`;

      try {
        await uploadWithRetry(filePath, currentFile, currentFile.type || 'video/mp4');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Upload failed';
        throw new Error(`Video upload failed: ${msg}`);
      }

      const { data: pubUrl } = supabase.storage.from('vault-images').getPublicUrl(filePath);
      return pubUrl.publicUrl;
    } else {
      let fileToUpload: File | Blob = currentFile;
      let finalExt = 'jpg';
      let finalContentType = 'image/jpeg';
      try {
        fileToUpload = await imageCompression(currentFile, {
          maxSizeMB: 0.28,
          maxWidthOrHeight: 1600,
          initialQuality: 0.80,
          fileType: 'image/jpeg',
          useWebWorker: false,
        });
      } catch {
        fileToUpload = currentFile;
        finalExt =
          (currentFile.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') ||
          'jpg';
        finalContentType = currentFile.type || 'image/jpeg';
      }

      const filePath = `${userProfile.id}/${Date.now()}-${indexTag}.${finalExt}`;
      try {
        await uploadWithRetry(filePath, fileToUpload, finalContentType);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Upload failed';
        throw new Error(`Image upload failed: ${msg}`);
      }

      const { data: pubUrl } = supabase.storage.from('vault-images').getPublicUrl(filePath);
      return pubUrl.publicUrl;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!ffUid.trim()) {
      setError('Please enter your Free Fire UID.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a listing headline.');
      return;
    }
    if (numericPrice < 100) {
      setError('Minimum listing price must be at least \u20B9100.');
      return;
    }
    if (!profileFile) {
      setError('Please upload a Profile Photo or Video in Section 1.');
      return;
    }
    if (collectionFiles.length === 0) {
      setError('Please upload at least 1 photo or video in Section 2 (Full Collection).');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Seller Responsibility & Terms & Conditions before submitting.');
      return;
    }

    // ff-bg-upload-v1: Run compression & upload in background so user can keep browsing
    const reportProgress = (msg: string) => {
      setProgressText(msg);
      onBackgroundStatus?.({ status: 'uploading', text: msg });
    };
    setSubmitting(true);
    reportProgress('Preparing upload in background...');
    if (onBackgroundStart) {
      onBackgroundStart();
    }
    try {
      await supabase.from('profiles').upsert(
        {
          id: userProfile.id,
          email: userProfile.email,
          username: userProfile.username,
          role: userProfile.role,
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );

      const uploadedUrls: string[] = [];

      reportProgress('Uploading Profile Media...');
      const profileUrl = await uploadSingleMedia(profileFile, 'profile');
      uploadedUrls.push(profileUrl);

      for (let i = 0; i < collectionFiles.length; i++) {
        reportProgress(`Uploading Collection (${i + 1}/${collectionFiles.length})...`);
        const colUrl = await uploadSingleMedia(collectionFiles[i], `col-${i}`);
        uploadedUrls.push(colUrl);
      }

      reportProgress('Submitting ID for Admin Approval...');
      const { data: inserted, error: insertError } = await supabase
        .from('listings')
        .insert({
          seller_id: userProfile.id,
          ff_uid: ffUid.trim(),
          title: title.trim(),
          account_level: Number(accountLevel) || 60,
          price: numericPrice,
          evo_guns: [],
          bundles: [],
          description: `Login: ${loginType}`,
          images: uploadedUrls,
          status: 'pending',
        })
        .select('id')
        .single();

      if (insertError) throw new Error(insertError.message);

      fetch('/api/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'listing_submitted',
          listingId: inserted.id,
        }),
      }).catch(() => {});

      setSubmitted(true);
      setTimeout(() => {
        onBackgroundStatus?.({ status: 'done', text: 'ID submitted for Admin Approval!' });
      onSuccess();
      }, 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Submission failed';
      setError(msg);
    } finally {
      setSubmitting(false);
      setProgressText('');
    }
  };

  if (submitted) {
    return (
      <div className="max-w-xl mx-auto bg-zinc-900 border border-emerald-500/40 rounded-2xl p-8 text-center">
        <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto mb-3" />
        <h2 className="text-2xl font-bold text-white">ID Submitted for Admin Verification</h2>
        <p className="text-zinc-400 mt-2 text-sm">
          Your account has been queued for admin review. Once approved, it will go live on the marketplace and you will receive an email notification.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto bg-zinc-900/90 border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-xl">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2.5 rounded-xl bg-amber-400/10 border border-amber-400/30">
          <ShieldCheck className="w-6 h-6 text-amber-400" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">Sell Your Free Fire ID</h2>
          <p className="text-xs text-zinc-400">
            Published after Admin Verification • Off-platform phone numbers are strictly prohibited
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">Free Fire UID *</label>
            <input
              type="text"
              placeholder="e.g. 1234567890"
              value={ffUid}
              onChange={(e) => setFfUid(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">Account Level *</label>
            <input
              type="number"
              min={1}
              value={accountLevel}
              onChange={(e) => setAccountLevel(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">Listing Headline *</label>
          <input
            type="text"
            placeholder="e.g. Lv 74 Veteran ID | Prime Vault + Rare Emotes"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1.5">Login Binding Type *</label>
          <div className="grid grid-cols-2 gap-3">
            {(['Google', 'Fake Mail'] as const).map((option) => {
              const active = loginType === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => setLoginType(option)}
                  className={`py-3 px-4 rounded-xl border text-sm font-bold transition flex items-center justify-center gap-2 ${
                    active
                      ? 'bg-amber-400 text-zinc-950 border-amber-400'
                      : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <span>{active ? '●' : '○'}</span>
                  <span>{option}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">Asking Price ({'\u20B9'} INR) *</label>
          <input
            type="number"
            min={100}
            placeholder="e.g. 5000"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
          />
          {numericPrice > 0 && (
            <div className="mt-2 p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs flex flex-wrap justify-between gap-2">
              <span className="text-zinc-400">
                Min Buyer Offer (70%): <strong className="text-amber-400">{'\u20B9'}{minOfferAllowed.toLocaleString('en-IN')}</strong>
              </span>
              <span className="text-zinc-400">
                Seller Fee : <strong className="text-rose-400">-{'\u20B9'}{sellerFee.toLocaleString('en-IN')}</strong>
              </span>
              <span className="text-zinc-300">
                Your Net Payout: <strong className="text-emerald-400">{'\u20B9'}{netPayout.toLocaleString('en-IN')}</strong>
              </span>
            </div>
          )}
        </div>

        <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-bold text-amber-400 uppercase tracking-wide">
              <UserCheck className="w-4 h-4" /> 1. Profile Photo / Video (Card Cover) *
            </label>
            <span className="text-[11px] text-zinc-500">1 File (Photo or Video)</span>
          </div>

          {!profileFile ? (
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-800 hover:border-amber-400/60 rounded-xl p-4 cursor-pointer bg-zinc-900/40 transition">
              <Upload className="w-5 h-5 text-amber-400 mb-1" />
              <span className="text-xs text-zinc-200 font-medium">
                Upload Main Profile Screenshot or Lobby Video
              </span>
              <span className="text-[11px] text-zinc-500 mt-0.5">
                Displayed as the primary cover on your marketplace card
              </span>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={handleProfileFileChange}
                className="hidden"
              />
            </label>
          ) : (
            <div className="flex items-center justify-between bg-zinc-900 border border-amber-400/40 rounded-xl px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                {profileFile.type.startsWith('video/') ? (
                  <Film className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                )}
                <span className="font-semibold text-white truncate">{profileFile.name}</span>
                <span className="text-[10px] uppercase px-2 py-0.5 rounded bg-amber-400/15 text-amber-300 shrink-0">
                  Profile Cover
                </span>
              </div>
              <button
                type="button"
                onClick={() => setProfileFile(null)}
                className="text-zinc-400 hover:text-red-400 ml-2"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 uppercase tracking-wide">
              <Layers className="w-4 h-4" /> 2. Full Collection (Photos & Videos) *
            </label>
            <span className="text-xs font-semibold text-zinc-300">
              {collectionFiles.length} / {MAX_COLLECTION_FILES} selected
            </span>
          </div>

          {collectionFiles.length < MAX_COLLECTION_FILES && (
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-800 hover:border-emerald-400/60 rounded-xl p-5 cursor-pointer bg-zinc-900/40 transition">
              <Upload className="w-6 h-6 text-emerald-400 mb-1.5" />
              <span className="text-xs text-zinc-200 font-medium">
                Upload Full Vault Collection (Select Photos & Videos Together)
              </span>
              <span className="text-[11px] text-zinc-500 mt-0.5">
                JPG, PNG, WEBP, MP4, MOV • Max {MAX_COLLECTION_FILES} files (Video max {MAX_VIDEO_MB}MB)
              </span>
              <input
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handleCollectionChange}
                className="hidden"
              />
            </label>
          )}

          {collectionFiles.length > 0 && (
            <div className="pt-1 flex flex-wrap gap-2">
              {collectionFiles.map((f, idx) => {
                const isVid = f.type.startsWith('video/');
                return (
                  <div
                    key={idx}
                    className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 px-3 py-1.5 rounded-lg"
                  >
                    {isVid ? (
                      <Film className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    ) : (
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                    <span className="truncate max-w-[140px]">{f.name}</span>
                    <button
                      type="button"
                      onClick={() => removeCollectionFile(idx)}
                      className="text-zinc-400 hover:text-red-400"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5">
          <label className="flex items-start gap-2.5 cursor-pointer text-xs text-zinc-300 leading-relaxed">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 accent-amber-400 w-4 h-4 shrink-0"
            />
            <span>
              I confirm that I am the rightful owner of this account, it is unbanned, and I take full responsibility for completing the 2-Step Escrow transfer without sharing external contact details. I agree to the{' '}
              <button
                type="button"
                onClick={onOpenTerms}
                className="text-amber-400 underline hover:text-amber-300 font-semibold"
              >
                Terms & Conditions and User Responsibility Policy
              </button>
              .
            </span>
          </label>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/50 text-red-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-zinc-950 font-bold py-3.5 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> {progressText || 'Submitting...'}
            </>
          ) : (
            'Submit ID for Admin Approval'
          )}
        </button>
      </form>
    </div>
  );
}