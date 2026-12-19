'use client';

import { useEffect, useState, useCallback , useRef } from 'react';
import { Shield, PlusCircle, MessageSquare, Search, LogIn, LogOut, CheckCircle, Clock, XCircle, Eye, X, Lock, Loader2, Play, UserCheck, Layers, Scale, AlertTriangle, ShoppingBag, Share2, Check } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Deal, Listing, Profile } from '@/types/marketplace';
import SellIdForm from './SellIdForm';
import OfferModal from './OfferModal';
import EditListingModal from './EditListingModal';
import AdminPanel from './AdminPanel';
import DealRoom from './DealRoom';
import TermsModal from './TermsModal';
import BrandLogo from './BrandLogo';

interface MarketplaceAppProps {
  initialListings: Listing[];
}

const ADMIN_EMAILS = ['yashmishrabolte@gmail.com', 'yashmishrabolteemail@gmail.com'];
const isVideoUrl = (url: string) => /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(url);

export default function MarketplaceApp({ initialListings }: MarketplaceAppProps) {
const supabase = createClient();
  const [activeTab, setActiveTab] = useState<'market' | 'sell' | 'deals' | 'admin'>('market');
  const [marketView, setMarketView] = useState<'live' | 'sold_archive'>('live');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [listings, setListings] = useState<Listing[]>(initialListings);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [myDeals, setMyDeals] = useState<Deal[]>([]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'level_desc'>('newest');
  const [budgetFilter, setBudgetFilter] = useState<'all' | 'under_5k' | '5k_15k' | '15k_30k' | 'above_30k'>('all');
  const [minLevelFilter, setMinLevelFilter] = useState<'all' | '60' | '70' | '80'>('all');
  // ff-load-more-v1: Render 24 IDs per batch for fast mobile/APK performance
  const [visibleCount, setVisibleCount] = useState(24);
  useEffect(() => {
    setVisibleCount(24);
  }, [marketView, search, sortBy, budgetFilter, minLevelFilter]);
  const [offerTarget, setOfferTarget] = useState<{ listing: Listing; mode: 'buy' | 'offer' } | null>(null);
  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [galleryListing, setGalleryListing] = useState<Listing | null>(null);
  const [copiedListingId, setCopiedListingId] = useState<string | null>(null);
  const [sharedUrlHandled, setSharedUrlHandled] = useState(false);

  const openListingGallery = (item: Listing) => {
    setGalleryListing(item);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('id', item.id);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const closeListingGallery = () => {
    setGalleryListing(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('id')) {
        url.searchParams.delete('id');
        window.history.replaceState({}, '', url.toString());
      }
    }
  };

  const handleShareListing = async (item: Listing, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const shareUrl = `${window.location.origin}/?id=${item.id}`;
    const shareText = `${item.title} | UID: ${item.ff_uid} | Price: \u20B9${item.price.toLocaleString('en-IN')}`;

    try {
      if (typeof navigator !== 'undefined' && navigator.share && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
        await navigator.share({
          title: `YashMishra FF Vault — ${item.title}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopiedListingId(item.id);
      setTimeout(() => setCopiedListingId((prev) => (prev === item.id ? null : prev)), 2200);
    } catch {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedListingId(item.id);
        setTimeout(() => setCopiedListingId((prev) => (prev === item.id ? null : prev)), 2200);
      } catch {}
    }
  };

  useEffect(() => {
    if (sharedUrlHandled || typeof window === 'undefined' || listings.length === 0) return;
    const idParam = new URLSearchParams(window.location.search).get('id');
    if (!idParam) {
      setSharedUrlHandled(true);
      return;
    }
    const matched = listings.find(
      (l) => l.id === idParam || String(l.ff_uid) === idParam
    );
    if (matched) {
      setGalleryListing(matched);
      setSharedUrlHandled(true);
    }
  }, [listings, sharedUrlHandled]);
  const [activeDealId, setActiveDealId] = useState<string | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  // ff-bg-upload-bar-v1: Floating background upload progress tracker
  const [bgUpload, setBgUpload] = useState<{
    status: 'uploading' | 'done' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (bgUpload?.status === 'done') {
      const t = setTimeout(() => setBgUpload(null), 5000);
      return () => clearTimeout(t);
    }
  }, [bgUpload]);
  // ff-pull-refresh-v1: Mobile & APK Pull-to-Refresh
  const [pullDistance, setPullDistance] = useState(0);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const pullStartYRef = useRef<number | null>(null);
  const pullDistRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const canPull = () =>
      window.scrollY <= 0 &&
      !activeDealId &&
      !showAuthModal &&
      !showTermsModal &&
      !offerTarget &&
      !editTarget &&
      !galleryListing;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || !canPull() || isPullRefreshing) {
        pullStartYRef.current = null;
        return;
      }
      pullStartYRef.current = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (pullStartYRef.current === null || isPullRefreshing) return;
      if (window.scrollY > 0) {
        pullStartYRef.current = null;
        pullDistRef.current = 0;
        setPullDistance(0);
        return;
      }
      const delta = e.touches[0].clientY - pullStartYRef.current;
      if (delta > 0) {
        const damped = Math.min(90, Math.round(delta * 0.45));
        pullDistRef.current = damped;
        setPullDistance(damped);
      } else {
        pullDistRef.current = 0;
        setPullDistance(0);
      }
    };

    const onTouchEnd = () => {
      if (pullStartYRef.current === null) return;
      pullStartYRef.current = null;
      if (pullDistRef.current >= 65) {
        setIsPullRefreshing(true);
        setPullDistance(56);
        window.location.reload();
      } else {
        pullDistRef.current = 0;
        setPullDistance(0);
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [activeDealId, showAuthModal, showTermsModal, offerTarget, editTarget, galleryListing, isPullRefreshing]);
  // ff-back-guard-v1: Prevent browser/APK Back button from closing app abruptly
  const isPoppingBackRef = useRef(false);
  const backStateRef = useRef({
    activeTab: 'market' as 'market' | 'sell' | 'deals' | 'admin',
    activeDealId: null as string | null,
    hasModal: false,
  });

  useEffect(() => {
    const hasModal = Boolean(
      showAuthModal || showTermsModal || offerTarget || editTarget || galleryListing
    );
    backStateRef.current = { activeTab, activeDealId, hasModal };

    if (typeof window === 'undefined') return;
    if (isPoppingBackRef.current) {
      isPoppingBackRef.current = false;
      return;
    }

    if (activeTab !== 'market' || activeDealId || hasModal) {
      window.history.pushState({ ffBackGuard: true }, '');
    }
  }, [activeTab, activeDealId, showAuthModal, showTermsModal, offerTarget, editTarget, galleryListing]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.history.replaceState({ ffBackGuard: true, root: true }, '');
    window.history.pushState({ ffBackGuard: true, guard: true }, '');

    const handlePopState = () => {
      const curr = backStateRef.current;
      if (curr.hasModal) {
        isPoppingBackRef.current = true;
        setShowAuthModal(false);
        setShowTermsModal(false);
        setOfferTarget(null);
        setEditTarget(null);
        setGalleryListing(null);
        return;
      }
      if (curr.activeDealId) {
        isPoppingBackRef.current = true;
        setActiveDealId(null);
        return;
      }
      if (curr.activeTab !== 'market') {
        isPoppingBackRef.current = true;
        setActiveTab('market');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authStep, setAuthStep] = useState<'credentials' | 'otp' | 'forgot' | 'reset'>('credentials');
  const [authNewPassword, setAuthNewPassword] = useState('');
  const [resetOtpVerified, setResetOtpVerified] = useState(false);
  const [authOtp, setAuthOtp] = useState('');
  const [authInfo, setAuthInfo] = useState('');

  const loadData = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const user = session?.user ?? null;
    let currentProfile: Profile | null = null;

    if (user && user.email) {
      const isAdminEmail = ADMIN_EMAILS.includes(user.email.toLowerCase());
      const { data: prof } = await supabase
        .from('profiles')
        .select('id, username, avatar_url, role, created_at')
        .eq('id', user.id)
        .maybeSingle();

      if (prof) {
        currentProfile = { ...prof, email: user.email } as Profile;
      } else {
        const cleanBase = user.email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '').slice(0, 10) || 'PLAYER';
        const fallbackHandle = `@${cleanBase.toUpperCase()}_${Math.floor(100 + Math.random() * 899)}`;
        const { data: created, error: createProfErr } = await supabase
          .from('profiles')
          .upsert({
            id: user.id,
            email: user.email,
            username: fallbackHandle,
            avatar_url: '',
            role: isAdminEmail ? 'admin' : 'user',
          })
          .select('id, username, avatar_url, role, created_at')
          .single();
        if (createProfErr) console.error('Profile upsert error:', createProfErr);

        currentProfile = created ? ({ ...created, email: user.email } as Profile) : {
          id: user.id,
          email: user.email,
          username: fallbackHandle,
          avatar_url: '',
          role: isAdminEmail ? 'admin' : 'user',
          created_at: new Date().toISOString(),
        };
      }
      setProfile(currentProfile);
    } else {
      setProfile(null);
    }

    const { data: pubListings } = await supabase
      .from('listings')
      .select('*, seller:profiles(id, username, avatar_url, role, created_at)')
      .in('status', ['approved', 'sold'])
      .order('created_at', { ascending: false });

    if (pubListings) setListings(pubListings as Listing[]);

    if (currentProfile) {
      const [{ data: mine }, { data: dealsData }] = await Promise.all([
        supabase
          .from('listings')
          .select('*')
          .eq('seller_id', currentProfile.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('deals')
          .select(
            '*, listing:listings(*), buyer:profiles!deals_buyer_id_fkey(id, username, avatar_url, role, created_at), seller:profiles!deals_seller_id_fkey(id, username, avatar_url, role, created_at)'
          )
          .or(`buyer_id.eq.${currentProfile.id},seller_id.eq.${currentProfile.id}`)
          .order('updated_at', { ascending: false }),
      ]);

      if (mine) setMyListings(mine as Listing[]);
      if (dealsData) setMyDeals(dealsData as Deal[]);
    }
  }, [supabase]);

  useEffect(() => {
    loadData();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadData();
    });
    return () => subscription.unsubscribe();
  }, [loadData, supabase]);

  const handleEmailPasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      const cleanEmail = authEmail.trim();
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: authPassword,
      });

      if (!signInError && signInData.session) {
        setShowAuthModal(false);
        setAuthEmail('');
        setAuthPassword('');
        await loadData();
        return;
      }

      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password: authPassword,
      });

      if (signUpError) {
        setAuthError(signUpError.message);
        return;
      }

      if (signUpData.session) {
        setShowAuthModal(false);
        setAuthStep('credentials');
        setAuthEmail('');
        setAuthPassword('');
        setAuthOtp('');
        setAuthInfo('');
        await loadData();
      } else if (
        signUpData.user &&
        Array.isArray(signUpData.user.identities) &&
        signUpData.user.identities.length === 0
      ) {
        setAuthError('Incorrect password for this email. Please try again.');
      } else {
        setAuthStep('otp');
        setAuthOtp('');
        setAuthInfo('We sent a verification code to ' + cleanEmail + '. Check your Inbox or Spam folder.');
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthInfo('');
    const codeVal = authOtp.trim();
    if (codeVal.length < 6) {
      setAuthError('Please enter the verification code.');
      return;
    }
    setAuthLoading(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: authEmail.trim(),
        token: codeVal,
        type: 'signup',
      });
      if (error) {
        setAuthError(error.message);
        return;
      }
      if (data.session) {
        setShowAuthModal(false);
        setAuthStep('credentials');
        setAuthEmail('');
        setAuthPassword('');
        setAuthOtp('');
        setAuthInfo('');
        await loadData();
      } else {
        setAuthStep('credentials');
        setAuthInfo('Account verified! Please sign in with your email and password.');
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setAuthError('');
    setAuthInfo('');
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: authEmail.trim(),
      });
      if (error) {
        setAuthError(error.message);
      } else {
        setAuthInfo('New verification code sent! Check your Gmail inbox or spam folder.');
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Failed to resend code');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSendResetCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAuthError('');
    setAuthInfo('');
    const cleanEmail = authEmail.trim();
    if (!cleanEmail) {
      setAuthError('Please enter your email address.');
      return;
    }
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);
      if (error) {
        setAuthError(error.message);
        return;
      }
      setAuthStep('reset');
      setAuthOtp('');
      setAuthNewPassword('');
      setResetOtpVerified(false);
      setAuthInfo('Reset code sent to ' + cleanEmail + '. Check your Inbox or Spam folder.');
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Failed to send reset code');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthInfo('');
    const cleanEmail = authEmail.trim();
    const codeVal = authOtp.trim();
    if (!resetOtpVerified && codeVal.length < 6) {
      setAuthError('Please enter the verification code from your email.');
      return;
    }
    if (authNewPassword.length < 6) {
      setAuthError('New password must be at least 6 characters.');
      return;
    }
    setAuthLoading(true);
    try {
      if (!resetOtpVerified) {
        const { error: otpError } = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: codeVal,
          type: 'recovery',
        });
        if (otpError) {
          setAuthError(otpError.message);
          return;
        }
        setResetOtpVerified(true);
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password: authNewPassword,
      });
      if (updateError) {
        setAuthError(updateError.message);
        return;
      }

      setShowAuthModal(false);
      setAuthStep('credentials');
      setAuthEmail('');
      setAuthPassword('');
      setAuthOtp('');
      setAuthNewPassword('');
      setResetOtpVerified(false);
      setAuthInfo('');
      await loadData();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) setAuthError(error.message);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setActiveTab('market');
    setActiveDealId(null);
  };

  const triggerBuyOrOffer = (item: Listing, mode: 'buy' | 'offer') => {
    if (!profile) {
      setShowAuthModal(true);
      return;
    }
    setGalleryListing(null);
    setOfferTarget({ listing: item, mode });
  };

  const filteredListings = listings
    .filter((item) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        String(item.ff_uid).toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.seller?.username || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (budgetFilter === 'under_5k' && item.price >= 5000) return false;
      if (budgetFilter === '5k_15k' && (item.price < 5000 || item.price > 15000)) return false;
      if (budgetFilter === '15k_30k' && (item.price <= 15000 || item.price > 30000)) return false;
      if (budgetFilter === 'above_30k' && item.price <= 30000) return false;

      if (minLevelFilter !== 'all' && item.account_level < Number(minLevelFilter)) return false;

      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      if (sortBy === 'level_desc') return b.account_level - a.account_level;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  const openProtectedTab = (tab: 'sell' | 'deals') => {
    if (!profile) {
      setShowAuthModal(true);
      return;
    }
    setActiveDealId(null);
    setActiveTab(tab);
  };


  // ff-sold-24h-v1: Keep sold IDs in Marketplace for 24h, then move to Sold Accounts section
  const isArchivedSoldListing = (item: Listing) => {
    if (item.status !== 'sold') return false;
    const raw = item as unknown as Record<string, unknown>;
    const ts =
      (typeof raw.sold_at === 'string' && raw.sold_at) ||
      (typeof raw.updated_at === 'string' && raw.updated_at) ||
      (typeof item.created_at === 'string' && item.created_at) ||
      '';
    if (!ts) return false;
    const soldMs = new Date(ts).getTime();
    if (Number.isNaN(soldMs)) return false;
    return Date.now() - soldMs > 24 * 60 * 60 * 1000;
  };

  const liveMarketListings = filteredListings.filter((item) => !isArchivedSoldListing(item));
  const soldArchiveListings = filteredListings.filter((item) => isArchivedSoldListing(item));
  const displayedListings = marketView === 'sold_archive' ? soldArchiveListings : liveMarketListings;
  return (
    <div className="vault-grid-bg text-zinc-100 flex flex-col justify-between relative overflow-x-hidden flex-1">
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[680px] h-[280px] rounded-full bg-amber-400/10 blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-[420px] h-[260px] rounded-full bg-emerald-500/5 blur-[120px]" />
      </div>

      <div className="relative z-10">
        <header className="sticky top-0 z-40 bg-[#09090d]/85 backdrop-blur-xl border-b border-amber-400/15 shadow-[0_4px_30px_rgba(0,0,0,0.5)]"><div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={() => {
                setActiveDealId(null);
                setActiveTab('market');
              }}
              className="text-left cursor-pointer"
            >
              <BrandLogo />
            </button>

            <nav className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                onClick={() => {
                  setActiveDealId(null);
                  setActiveTab('market');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  activeTab === 'market' && !activeDealId
                    ? 'bg-amber-400 text-zinc-950 shadow-[0_0_20px_rgba(250,204,21,0.25)]'
                    : 'text-zinc-300 hover:bg-zinc-900/90'
                }`}
              >
                Marketplace
              </button>

              <button
                onClick={() => openProtectedTab('sell')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                  activeTab === 'sell'
                    ? 'bg-amber-400 text-zinc-950 shadow-[0_0_20px_rgba(250,204,21,0.25)]'
                    : 'text-zinc-300 hover:bg-zinc-900/90'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5" /> Sell Your ID
              </button>

              <button
                onClick={() => openProtectedTab('deals')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                  activeTab === 'deals' || activeDealId
                    ? 'bg-amber-400 text-zinc-950 shadow-[0_0_20px_rgba(250,204,21,0.25)]'
                    : 'text-zinc-300 hover:bg-zinc-900/90'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" /> My Deals
                {myDeals.length > 0 && (
                  <span className="bg-zinc-950 text-amber-400 px-1.5 py-0.5 rounded-full text-[10px]">
                    {myDeals.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setShowTermsModal(true)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 text-zinc-300 hover:bg-zinc-900/90 transition"
              >
                <Scale className="w-3.5 h-3.5 text-amber-400" /> Terms & Rules
              </button>

              {profile?.role === 'admin' && (
                <button
                  onClick={() => {
                    setActiveDealId(null);
                    setActiveTab('admin');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition ${
                    activeTab === 'admin'
                      ? 'bg-emerald-400 text-zinc-950 border-emerald-400'
                      : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/20'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" /> Admin
                </button>
              )}

              {profile ? (
                <div className="flex items-center gap-2 pl-2 border-l border-zinc-800">
                  <span className="text-xs font-semibold text-amber-300/90">
                    {profile.username}
                  </span>
                  <button
                    onClick={handleLogout}
                    title="Logout"
                    className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowAuthModal(true)}
                  className="bg-zinc-900 hover:bg-zinc-800 border border-amber-400/30 text-white text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5 text-amber-400" /> Login
                </button>
              )}
            </nav>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 py-8 flex-1 w-full pb-12">
          {activeDealId && profile ? (
            <DealRoom
              dealId={activeDealId}
              currentUser={profile}
              onBack={() => {
                setActiveDealId(null);
                loadData();
              }}
            />
          ) : activeTab === 'sell' && profile ? (
            <SellIdForm
              userProfile={profile}
              onBackgroundStart={() => {
                setActiveTab('market');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBackgroundStatus={(st) => setBgUpload(st)}
              onSuccess={() => {
                loadData();
              }}
              onOpenTerms={() => setShowTermsModal(true)}
            />
          ) : activeTab === 'admin' && profile?.role === 'admin' ? (
            <AdminPanel
              adminProfile={profile}
              onRefreshAll={loadData}
              onOpenDeal={(id) => setActiveDealId(id)}
            />
          ) : activeTab === 'deals' && profile ? (
            <div className="space-y-8">
              <div>
                <h2 className="text-xl font-bold text-white mb-4">My Live Escrow Deals ({myDeals.length})</h2>
                {myDeals.length === 0 ? (
                  <div className="bg-zinc-900/80 backdrop-blur-md border border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-400">
                    No active deals yet. Click Buy Now or Make Offer on any marketplace listing, or list your own Free Fire ID.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {myDeals.map((d) => {
                      const isBuyer = d.buyer_id === profile.id;
                      return (
                        <div
                          key={d.id}
                          className="bg-zinc-900/85 backdrop-blur-md border border-zinc-800 hover:border-amber-400/30 rounded-2xl p-5 flex flex-col justify-between gap-4 transition"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-amber-400/15 text-amber-400">
                                {isBuyer ? 'Buying' : 'Selling'} • {d.status.replace('_', ' ')}
                              </span>
                              <span className="text-xs text-zinc-400">Step {d.escrow_step}/2</span>
                            </div>
                            <h3 className="font-bold text-white">{d.listing?.title}</h3>
                            <p className="text-xs text-zinc-400 mt-1">
                              Price: <strong className="text-white">{'\u20B9'}{d.offer_amount.toLocaleString('en-IN')}</strong> •{' '}
                              {isBuyer
                                ? `Total Payable: \u20B9${d.buyer_total.toLocaleString('en-IN')}`
                                : `Net Payout: \u20B9${d.seller_payout.toLocaleString('en-IN')}`}
                            </p>
                          </div>

                          <button
                            onClick={() => setActiveDealId(d.id)}
                            className="w-full bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5"
                          >
                            <MessageSquare className="w-4 h-4" /> Enter Live Deal Room
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <h2 className="text-xl font-bold text-white mb-4">My Submitted IDs ({myListings.length})</h2>
                {myListings.length === 0 ? (
                  <p className="text-sm text-zinc-500">You have not submitted any IDs yet.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {myListings.map((item) => (
                      <div
                        key={item.id}
                        className="bg-zinc-900/85 backdrop-blur-md border border-zinc-800 rounded-2xl p-4 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-white text-sm">{item.title}</p>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            UID: {item.ff_uid} • {'\u20B9'}{item.price.toLocaleString('en-IN')}
                          </p>
                          {item.status === 'rejected' && item.rejection_reason && (
                            <p className="text-xs text-rose-400 mt-1">Reason: {item.rejection_reason}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.status !== 'sold' && (
                            <button
                              type="button"
                              onClick={() => setEditTarget(item)}
                              className="text-xs font-bold px-3 py-1 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/30 hover:bg-amber-400/25 transition"
                            >
                              Edit
                            </button>
                          )}
                          <span
                          className={`text-xs font-bold uppercase px-3 py-1 rounded-full flex items-center gap-1 ${
                            item.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : item.status === 'rejected'
                              ? 'bg-rose-500/15 text-rose-400'
                              : item.status === 'sold'
                              ? 'bg-zinc-800 text-zinc-300'
                              : 'bg-amber-400/15 text-amber-300'
                          }`}
                        >
                          {item.status === 'approved' && <CheckCircle className="w-3.5 h-3.5" />}
                          {item.status === 'pending' && <Clock className="w-3.5 h-3.5" />}
                          {item.status === 'rejected' && <XCircle className="w-3.5 h-3.5" />}
                          {item.status}
                        </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="relative overflow-hidden bg-gradient-to-br from-[#121218] via-[#0e0e13] to-amber-950/35 border border-amber-400/20 rounded-3xl p-6 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-[0_10px_40px_rgba(0,0,0,0.6)]">
                <svg
                  viewBox="0 0 200 200"
                  fill="none"
                  className="pointer-events-none absolute -right-10 -bottom-12 w-72 h-72 opacity-[0.07] text-amber-400"
                >
                  <circle cx="100" cy="100" r="90" stroke="currentColor" strokeWidth="4" />
                  <circle cx="100" cy="100" r="68" stroke="currentColor" strokeWidth="3" strokeDasharray="10 8" />
                  <circle cx="100" cy="100" r="42" stroke="currentColor" strokeWidth="4" />
                  <line x1="100" y1="6" x2="100" y2="194" stroke="currentColor" strokeWidth="2" />
                  <line x1="6" y1="100" x2="194" y2="100" stroke="currentColor" strokeWidth="2" />
                </svg>

                <div className="space-y-2.5 max-w-xl relative z-10">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 bg-amber-400/10 border border-amber-400/30 px-3 py-1 rounded-full">
                    <Shield className="w-3.5 h-3.5" /> Official Escrow Vault • Admin Verified
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    Buy & Sell Verified Free Fire Accounts Safely
                  </h1>
                  <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                    Every account is manually reviewed before listing. Buy instantly at the asking price or submit an offer from 70% minimum inside our 2-Step Binding Escrow Deal Room.
                  </p>
                </div>

                <div className="relative w-full lg:w-80 z-10">
                  <Search className="w-4 h-4 text-amber-400/70 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    placeholder="Search UID, Google, Fake Mail..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full bg-zinc-950/90 border border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400 shadow-inner"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-zinc-900/75 backdrop-blur-md border border-zinc-800/90 rounded-2xl p-4 flex items-start gap-3">
                  <Shield className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-white">Seller Ownership Responsibility</p>
                    <p className="text-zinc-400 mt-0.5">
                      Sellers must list only unbanned, rightful accounts and complete recovery removal in Step 1.
                    </p>
                  </div>
                </div>
                <div className="bg-zinc-900/75 backdrop-blur-md border border-zinc-800/90 rounded-2xl p-4 flex items-start gap-3">
                  <Lock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-white">Buyer Verification Responsibility</p>
                    <p className="text-zinc-400 mt-0.5">
                      Buyers must inspect vault media before buying and secure credentials immediately in Step 2.
                    </p>
                  </div>
                </div>
                <div className="bg-zinc-900/75 backdrop-blur-md border border-zinc-800/90 rounded-2xl p-4 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-white">Strict Deal Room Policy</p>
                    <p className="text-zinc-400 mt-0.5">
                      Off-platform phone/WhatsApp deals are unsupported.{' '}
                      <button
                        onClick={() => setShowTermsModal(true)}
                        className="text-amber-400 underline hover:text-amber-300 font-semibold"
                      >
                        Read full Terms
                      </button>
                    </p>
                  </div>
                </div>
              </div>

              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 bg-zinc-900/75 backdrop-blur-md border border-amber-400/20 rounded-2xl p-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={budgetFilter}
                    onChange={(e) => setBudgetFilter(e.target.value as typeof budgetFilter)}
                    className="bg-zinc-950/90 text-zinc-200 text-xs font-medium px-3 py-2 rounded-xl border border-zinc-800 focus:border-amber-400/50 focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Budgets</option>
                    <option value="under_5k">Under ₹5,000</option>
                    <option value="5k_15k">₹5,000 – ₹15,000</option>
                    <option value="15k_30k">₹15,000 – ₹30,000</option>
                    <option value="above_30k">Above ₹30,000</option>
                  </select>

                  <select
                    value={minLevelFilter}
                    onChange={(e) => setMinLevelFilter(e.target.value as typeof minLevelFilter)}
                    className="bg-zinc-950/90 text-zinc-200 text-xs font-medium px-3 py-2 rounded-xl border border-zinc-800 focus:border-amber-400/50 focus:outline-none cursor-pointer"
                  >
                    <option value="all">Any Level</option>
                    <option value="60">Lv. 60+</option>
                    <option value="70">Lv. 70+</option>
                    <option value="80">Lv. 80+</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="bg-zinc-950/90 text-amber-300 text-xs font-semibold px-3 py-2 rounded-xl border border-amber-400/25 focus:border-amber-400/60 focus:outline-none cursor-pointer"
                  >
                    <option value="newest">Sort: Newest First</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="level_desc">Level: High to Low</option>
                  </select>

                  {(budgetFilter !== 'all' || minLevelFilter !== 'all' || sortBy !== 'newest' || search.trim() !== '') && (
                    <button
                      type="button"
                      onClick={() => {
                        setBudgetFilter('all');
                        setMinLevelFilter('all');
                        setSortBy('newest');
                        setSearch('');
                      }}
                      className="text-xs font-semibold text-amber-400 hover:text-amber-300 px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-400/20 transition cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>

                <span className="text-xs text-zinc-400 font-medium px-1">
                  Showing <strong className="text-amber-300">{displayedListings.length}</strong> ID{displayedListings.length === 1 ? '' : 's'}
                </span>
              </div>

              {/* ff-golden-market-switch-v1: Separate Golden Highlighted Market / Sold Switcher */}
              <div className="my-5 rounded-2xl p-1.5 bg-gradient-to-r from-amber-500/25 via-yellow-300/20 to-amber-500/25 border border-amber-400/55 shadow-[0_0_28px_rgba(251,191,36,0.25)] backdrop-blur-md">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMarketView('live')}
                    className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      marketView === 'live'
                        ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-400 text-zinc-950 shadow-[0_0_20px_rgba(251,191,36,0.6)] scale-[1.01]'
                        : 'bg-zinc-950/75 text-amber-200/90 hover:text-amber-100 border border-amber-400/25'
                    }`}
                  >
                    <span>Live Market</span>
                    <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                      marketView === 'live' ? 'bg-zinc-950/20 text-zinc-950' : 'bg-amber-400/15 text-amber-300'
                    }`}>
                      {liveMarketListings.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMarketView('sold_archive')}
                    className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      marketView === 'sold_archive'
                        ? 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-400 text-zinc-950 shadow-[0_0_20px_rgba(251,191,36,0.6)] scale-[1.01]'
                        : 'bg-zinc-950/75 text-amber-200/90 hover:text-amber-100 border border-amber-400/25'
                    }`}
                  >
                    <span>Sold Accounts</span>
                    <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                      marketView === 'sold_archive' ? 'bg-zinc-950/20 text-zinc-950' : 'bg-amber-400/15 text-amber-300'
                    }`}>
                      {soldArchiveListings.length}
                    </span>
                  </button>
                </div>
              </div>

              {displayedListings.length === 0 ? (
                <div className="bg-zinc-900/75 backdrop-blur-md border border-zinc-800 rounded-2xl p-12 text-center">
                  <p className="text-zinc-300 font-semibold">No approved listings are live right now.</p>
                  <p className="text-xs text-zinc-500 mt-1">
                    Click •Sell Your ID• to submit your Free Fire account for verification.
                  </p>
                </div>
              ) : (
                <>
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {displayedListings.slice(0, visibleCount).map((item) => {
                    const isSold = item.status === 'sold';
                    const isOwn = profile?.id === item.seller_id;
                    const minOffer = Math.ceil(item.price * 0.7);
                    const loginBadge = item.description?.split('|')[0]?.trim();
                    const profileMedia = item.images[0];
                    const profileIsVideo = profileMedia ? isVideoUrl(profileMedia) : false;
                    const collectionCount = Math.max(0, item.images.length - 1);

                    return (
                      <div
                        key={item.id}
                        className="bg-zinc-900/85 backdrop-blur-md border border-zinc-800 hover:border-amber-400/40 rounded-2xl overflow-hidden flex flex-col justify-between transition shadow-[0_8px_24px_rgba(0,0,0,0.4)]"
                      >
                        <div>
                          <div className="relative h-48 bg-zinc-950">
                            {profileMedia ? (
                              profileIsVideo ? (
                                <video
                                  src={profileMedia}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <img
                                  src={profileMedia}
                                  alt={item.title}
                                  className="w-full h-full object-cover"
                                />
                              )
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-zinc-600 text-xs">
                                No Profile Media
                              </div>
                            )}
                            <span className="absolute top-3 left-3 bg-black/80 backdrop-blur-sm text-amber-400 text-[11px] font-bold px-2.5 py-1 rounded-lg border border-amber-400/20">
                              Lv. {item.account_level} • PROFILE
                            </span>
                            <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                              {profileIsVideo && (
                                <span className="bg-amber-400 text-zinc-950 text-[10px] font-extrabold px-2 py-0.5 rounded-md flex items-center gap-1">
                                  <Play className="w-3 h-3 fill-current" /> VIDEO
                                </span>
                              )}
                              <button
                                type="button"
                                title="Share ID Link"
                                onClick={(e) => handleShareListing(item, e)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-black/80 hover:bg-amber-500/25 text-amber-300 border border-amber-400/35 backdrop-blur-md shadow-lg transition cursor-pointer"
                              >
                                {copiedListingId === item.id ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                                  </>
                                ) : (
                                  <Share2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                            {item.images.length > 0 && (
                              <button
                                onClick={() => openListingGallery(item)}
                                className="absolute bottom-3 right-3 bg-black/85 hover:bg-black text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1 border border-zinc-700"
                              >
                                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                                {collectionCount > 0
                                  ? `Profile + Collection (${collectionCount})`
                                  : 'View Profile'}
                              </button>
                            )}
                            {isSold && (
                              <div className="absolute inset-0 bg-black/75 flex items-center justify-center">
                                <span className="bg-rose-500 text-white font-extrabold px-4 py-1.5 rounded-xl text-sm uppercase tracking-wider">
                                  SOLD OUT
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="p-4 space-y-2.5">
                            <div className="flex items-center justify-between text-[11px] text-zinc-400">
                              <span>UID: {item.ff_uid}</span>
                              <span>{item.seller?.username}</span>
                            </div>

                            <h3 className="font-bold text-white text-base line-clamp-2">{item.title}</h3>

                            {loginBadge && (
                              <div>
                                <span className="inline-block text-[11px] font-semibold bg-amber-400/10 text-amber-300 border border-amber-400/25 px-2.5 py-0.5 rounded-md">
                                  {loginBadge}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="p-4 pt-3 border-t border-zinc-800/80 space-y-3">
                          <div className="flex items-baseline justify-between">
                            <span className="text-xl font-extrabold text-emerald-400">
                              {'\u20B9'}{item.price.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[11px] text-zinc-500">
                              Min Offer: {'\u20B9'}{minOffer.toLocaleString('en-IN')}
                            </span>
                          </div>

                          {isSold ? (
                            <div className="w-full text-center py-2 rounded-xl bg-zinc-800 text-zinc-400 text-xs font-bold">
                              Sold Out
                            </div>
                          ) : isOwn ? (
                            <div className="w-full text-center py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-400 text-[11px] font-semibold">
                              Your Listing (Log in as a buyer to purchase)
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => triggerBuyOrOffer(item, 'buy')}
                                className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-1.5 shadow-[0_0_15px_rgba(16,185,129,0.22)]"
                              >
                                <ShoppingBag className="w-3.5 h-3.5" /> Buy Now
                              </button>
                              <button
                                onClick={() => triggerBuyOrOffer(item, 'offer')}
                                className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs py-2.5 px-3 rounded-xl transition"
                              >
                                Make Offer
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                {displayedListings.length > visibleCount && (
                  <div className="mt-6 flex justify-center">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + 24)}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-400 hover:brightness-110 text-zinc-950 text-xs sm:text-sm font-extrabold shadow-[0_0_20px_rgba(251,191,36,0.35)] transition cursor-pointer"
                    >
                      Load More IDs ({displayedListings.length - visibleCount} remaining)
                    </button>
                  </div>
                )}
                </>
              )}
            </div>
          )}
        </main>
      </div>

      <footer className="relative z-10 border-t border-amber-400/15 bg-[#08080b]/90 backdrop-blur-md py-6 px-4 mt-auto">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <BrandLogo compact />
            <span className="hidden sm:inline text-zinc-700">|</span>
            <p>Independent Community Escrow Marketplace (Not affiliated with Garena Free Fire)</p>
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setShowTermsModal(true)}
              className="text-zinc-300 hover:text-amber-400 font-semibold underline"
            >
              Terms & Conditions
            </button>
            <button
              onClick={() => setShowTermsModal(true)}
              className="text-zinc-300 hover:text-amber-400 font-semibold underline"
            >
              Buyer & Seller Responsibility
            </button>
          </div>
        </div>
      </footer>

      {editTarget && (
        <EditListingModal
          listing={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={() => {
            setEditTarget(null);
            loadData();
          }}
        />
      )}

      {offerTarget && profile && (
        <OfferModal
          listing={offerTarget.listing}
          buyerProfile={profile}
          initialMode={offerTarget.mode}
          onClose={() => setOfferTarget(null)}
          onDealCreated={(dealId) => {
            setOfferTarget(null);
            loadData();
            setActiveDealId(dealId);
          }}
          onOpenTerms={() => setShowTermsModal(true)}
        />
      )}

      {galleryListing && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-3xl w-full p-5 max-h-[85vh] overflow-y-auto relative space-y-6">
            <button
              onClick={closeListingGallery}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
                <h3 className="font-bold text-white text-lg">{galleryListing.title}</h3>
                <button
                  type="button"
                  onClick={(e) => handleShareListing(galleryListing, e)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/35 transition cursor-pointer"
                >
                  {copiedListingId === galleryListing.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" /> Link Copied!
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" /> Share ID Link
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-zinc-400">
                UID: {galleryListing.ff_uid} • Level {galleryListing.account_level} • Price:{' '}
                <strong className="text-emerald-400">{'\u20B9'}{galleryListing.price.toLocaleString('en-IN')}</strong>
              </p>
            </div>

            {galleryListing.images[0] && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 uppercase tracking-wide">
                  <UserCheck className="w-4 h-4" /> Profile Overview
                </div>
                {isVideoUrl(galleryListing.images[0]) ? (
                  <video
                    src={galleryListing.images[0]}
                    controls
                    playsInline
                    className="w-full max-h-80 rounded-xl border border-amber-400/30 bg-black"
                  />
                ) : (
                  <img
                    src={galleryListing.images[0]}
                    alt="Profile Overview"
                    className="w-full max-h-80 object-contain rounded-xl border border-amber-400/30 bg-zinc-950"
                  />
                )}
              </div>
            )}

            {galleryListing.images.length > 1 && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 uppercase tracking-wide">
                  <Layers className="w-4 h-4" /> Full Collection ({galleryListing.images.length - 1} Photos & Videos)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {galleryListing.images.slice(1).map((src, idx) =>
                    isVideoUrl(src) ? (
                      <video
                        key={idx}
                        src={src}
                        controls
                        playsInline
                        className="w-full rounded-xl border border-zinc-800 bg-black"
                      />
                    ) : (
                      <img
                        key={idx}
                        src={src}
                        alt={`Collection ${idx + 1}`}
                        className="w-full rounded-xl border border-zinc-800"
                      />
                    )
                  )}
                </div>
              </div>
            )}

            {galleryListing.status === 'approved' && profile?.id !== galleryListing.seller_id && (
              <div className="pt-3 border-t border-zinc-800 grid grid-cols-2 gap-3">
                <button
                  onClick={() => triggerBuyOrOffer(galleryListing, 'buy')}
                  className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-xs py-3 rounded-xl flex items-center justify-center gap-1.5"
                >
                  <ShoppingBag className="w-4 h-4" /> Buy Now ({'\u20B9'}{galleryListing.price.toLocaleString('en-IN')})
                </button>
                <button
                  onClick={() => triggerBuyOrOffer(galleryListing, 'offer')}
                  className="bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-xs py-3 rounded-xl"
                >
                  Make Offer (Min {'\u20B9'}{Math.ceil(galleryListing.price * 0.7).toLocaleString('en-IN')})
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showTermsModal && <TermsModal onClose={() => setShowTermsModal(false)} />}

      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-amber-400/25 rounded-2xl max-w-sm w-full p-6 relative shadow-2xl">
            <button
              onClick={() => {
                setShowAuthModal(false);
                setAuthError('');
                setAuthInfo('');
                setAuthStep('credentials');
                setAuthOtp('');
                setAuthNewPassword('');
                setResetOtpVerified(false);
              }}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="mb-4">
              <BrandLogo compact />
            </div>

            <h3 className="text-lg font-bold text-white mb-1">
              {authStep === 'forgot'
                ? 'Reset Password'
                : authStep === 'reset'
                  ? 'Set New Password'
                  : authStep === 'otp'
                    ? 'Verify Your Email'
                    : 'Sign In / Create Account'}
            </h3>
            <p className="text-xs text-zinc-400 mb-5">
              {authStep === 'forgot'
                ? 'Enter your account email to receive a password reset code.'
                : authStep === 'reset'
                  ? 'Enter the email code and choose a new password.'
                  : authStep === 'otp'
                    ? 'Enter the verification code sent to your email.'
                    : 'Enter your email and password • new accounts are registered automatically.'}
            </p>

            {authStep === 'forgot' ? (
              <form onSubmit={handleSendResetCode} className="space-y-3">
                <input
                  type="email"
                  required
                  placeholder="Enter your registered email"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-zinc-950 font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-1.5"
                >
                  {authLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Sending Code...
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" /> Send Reset Code
                    </>
                  )}
                </button>
                <p className="text-[11px] text-zinc-400 text-center">
                  After sending, check your <span className="text-amber-300 font-medium">Inbox or Spam</span> folder.
                </p>
                <div className="flex justify-center pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStep('credentials');
                      setAuthError('');
                      setAuthInfo('');
                      setAuthOtp('');
                      setAuthNewPassword('');
                      setResetOtpVerified(false);
                    }}
                    className="text-zinc-400 hover:text-white"
                  >
                    Back to Login
                  </button>
                </div>
              </form>
            ) : authStep === 'reset' ? (
              <form onSubmit={handleConfirmPasswordReset} className="space-y-3">
                {authInfo && (
                  <p className="text-xs text-amber-300 bg-amber-400/10 border border-amber-400/25 rounded-xl px-3 py-2">
                    {authInfo}
                  </p>
                )}
                {!resetOtpVerified ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    required
                    placeholder="Enter 8-digit reset code"
                    value={authOtp}
                    onChange={(e) => setAuthOtp(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full bg-zinc-950 border border-amber-400/40 rounded-xl px-3.5 py-3 text-center text-lg font-bold tracking-[0.25em] text-white focus:outline-none focus:border-amber-400"
                  />
                ) : (
                  <p className="text-xs text-emerald-400 bg-emerald-400/10 border border-emerald-400/25 rounded-xl px-3 py-2">
                    Code verified! Now enter a new password below.
                  </p>
                )}
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="New password (min 6 characters)"
                  value={authNewPassword}
                  onChange={(e) => setAuthNewPassword(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-zinc-950 font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-1.5"
                >
                  {authLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Updating...
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" /> {resetOtpVerified ? 'Save New Password' : 'Verify & Reset Password'}
                    </>
                  )}
                </button>
                {!resetOtpVerified && (
                  <p className="text-[11px] text-zinc-400 text-center">
                    Didn't see it? Check your <span className="text-amber-300 font-medium">Inbox or Spam</span> folder.
                  </p>
                )}
                <div className="flex items-center justify-between pt-1 text-xs">
                  {!resetOtpVerified ? (
                    <button
                      type="button"
                      disabled={authLoading}
                      onClick={() => handleSendResetCode()}
                      className="text-amber-400 hover:text-amber-300 font-medium"
                    >
                      Resend Code
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStep('credentials');
                      setAuthOtp('');
                      setAuthNewPassword('');
                      setResetOtpVerified(false);
                      setAuthError('');
                      setAuthInfo('');
                    }}
                    className="text-zinc-400 hover:text-white"
                  >
                    Back to Login
                  </button>
                </div>
              </form>
            ) : authStep === 'otp' ? (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                {authInfo && (
                  <p className="text-xs text-amber-300 bg-amber-400/10 border border-amber-400/25 rounded-xl px-3 py-2">
                    {authInfo}
                  </p>
                )}
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  required
                  placeholder="Enter 8-digit code"
                  value={authOtp}
                  onChange={(e) => setAuthOtp(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full bg-zinc-950 border border-amber-400/40 rounded-xl px-3.5 py-3 text-center text-lg font-bold tracking-[0.25em] text-white focus:outline-none focus:border-amber-400"
                />
                <p className="text-[11px] text-zinc-400 text-center">
                  Didn't receive the code? Check your <span className="text-amber-300 font-medium">Inbox or Spam</span> folder.
                </p>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-zinc-950 font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-1.5"
                >
                  {authLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Verifying...
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" /> Verify &amp; Create Account
                    </>
                  )}
                </button>
                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleResendOtp}
                    className="text-amber-400 hover:text-amber-300 font-medium"
                  >
                    Resend Code
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStep('credentials');
                      setAuthOtp('');
                      setAuthError('');
                      setAuthInfo('');
                    }}
                    className="text-zinc-400 hover:text-white"
                  >
                    Change Email
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleEmailPasswordAuth} className="space-y-3">
              <input
                type="email"
                required
                placeholder="Enter your email address"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 characters)"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
              />
              <div className="flex justify-end -mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthStep('forgot');
                      setAuthError('');
                      setAuthInfo('');
                      setAuthOtp('');
                      setAuthNewPassword('');
                      setResetOtpVerified(false);
                    }}
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-medium"
                  >
                    Forgot password?
                  </button>
                </div>
                <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-zinc-950 font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-1.5"
              >
                {authLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Signing In...
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" /> Instant Login / Register
                  </>
                )}
              </button>
            </form>
            )}

            <div className="relative my-4 text-center">
              <div className="border-t border-zinc-800" />
              <span className="bg-zinc-900 px-2 text-[11px] text-zinc-500 relative -top-2.5">
                OR
              </span>
            </div>

            <button
              onClick={handleGoogleLogin}
              className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-semibold text-xs py-2.5 rounded-xl transition"
            >
              Continue with Google
            </button>

            {authError && (
              <div className="mt-3 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                {authError}
              </div>
            )}
          </div>
        </div>
      )}
      {/* Pull-to-Refresh Indicator */}
      {(pullDistance > 8 || isPullRefreshing) && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-transform duration-150"
          style={{ top: `${Math.max(12, Math.min(pullDistance, 72))}px` }}
        >
          <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-zinc-900/95 border border-amber-400/40 shadow-lg text-xs font-bold text-amber-300 backdrop-blur-md">
            <span
              className={`inline-block w-3.5 h-3.5 rounded-full border-2 border-amber-400 border-t-transparent ${
                isPullRefreshing ? 'animate-spin' : ''
              }`}
              style={!isPullRefreshing ? { transform: `rotate(${pullDistance * 4}deg)` } : undefined}
            />
            {isPullRefreshing
              ? 'Refreshing...'
              : pullDistance >= 65
              ? 'Release to refresh'
              : 'Pull to refresh'}
          </div>
        </div>
      )}
      {/* Background Upload Floating Progress Bar */}
      {bgUpload && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md">
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border shadow-2xl backdrop-blur-md text-xs sm:text-sm font-bold ${
              bgUpload.status === 'done'
                ? 'bg-emerald-950/95 border-emerald-400/50 text-emerald-200'
                : bgUpload.status === 'error'
                ? 'bg-rose-950/95 border-rose-400/50 text-rose-200'
                : 'bg-zinc-900/95 border-amber-400/50 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {bgUpload.status === 'uploading' && (
                <span className="inline-block w-4 h-4 shrink-0 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
              )}
              <span className="truncate">{bgUpload.text}</span>
            </div>
            {bgUpload.status !== 'uploading' && (
              <button
                type="button"
                onClick={() => setBgUpload(null)}
                className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] shrink-0 cursor-pointer"
              >
                OK
              </button>
            )}
          </div>
        </div>
      )}
    
</div>
);
}

