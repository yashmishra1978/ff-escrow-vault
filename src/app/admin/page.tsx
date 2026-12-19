'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { RefreshCw, ShieldCheck, Users, UserPlus, Activity, ArrowLeft, AlertTriangle, Search, Check } from 'lucide-react';

type DashboardUser = {
  id: string;
  email: string;
  username: string;
  role: string;
  created_at: string | null;
  last_sign_in_at: string | null;
};

type AdminListing = {
  id: string;
  title: string | null;
  uid: string | null;
  price: number | null;
  status: string | null;
  created_at: string | null;
};

type DashboardData = {
  hasLoginTracking: boolean;
  stats: {
    totalUsers: number;
    newToday: number;
    loggedInToday: number;
    activeDeals: number;
    pendingComplaints: number;
  };
  pagination?: {
    usersPage: number;
    hasMoreUsers: boolean;
    listingsPage: number;
    totalListings: number;
    hasMoreListings: boolean;
  };
  recentLogins: DashboardUser[];
  newestUsers: DashboardUser[];
  listings: AdminListing[];
};

function formatTime(iso: string | null) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'logins' | 'new' | 'prices'>('logins');

  const [usersPage, setUsersPage] = useState(1);
  const [listingsPage, setListingsPage] = useState(1);

  const [searchQuery, setSearchQuery] = useState('');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [priceError, setPriceError] = useState('');

  const loadDashboard = useCallback(async (uPage = usersPage, lPage = listingsPage) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/dashboard?usersPage=${uPage}&listingsPage=${lPage}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to load admin dashboard.');
        setData(null);
      } else {
        setData(json);
        const drafts: Record<string, string> = {};
        for (const item of json.listings || []) {
          drafts[item.id] = item.price != null ? String(item.price) : '';
        }
        setPriceDrafts(drafts);
      }
    } catch {
      setError('Network error while loading dashboard.');
    } finally {
      setLoading(false);
    }
  }, [usersPage, listingsPage]);

  useEffect(() => {
    loadDashboard(usersPage, listingsPage);
  }, [usersPage, listingsPage, loadDashboard]);

  const handleSavePrice = async (listingId: string) => {
    setPriceError('');
    const draft = priceDrafts[listingId];
    const numPrice = Number(draft);
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      setPriceError('Enter a valid price greater than 0.');
      return;
    }

    setSavingId(listingId);
    try {
      const res = await fetch('/api/admin/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, price: Math.round(numPrice) }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPriceError(json.error || 'Failed to update price.');
      } else {
        setData((prev) =>
          prev
            ? {
                ...prev,
                listings: prev.listings.map((l) =>
                  l.id === listingId ? { ...l, price: json.listing?.price ?? Math.round(numPrice) } : l
                ),
              }
            : prev
        );
        setSavedId(listingId);
        setTimeout(() => {
          setSavedId((curr) => (curr === listingId ? null : curr));
        }, 2000);
      }
    } catch {
      setPriceError('Network error while saving price.');
    } finally {
      setSavingId(null);
    }
  };

  const activeList = tab === 'logins' ? data?.recentLogins || [] : data?.newestUsers || [];
  const filteredListings = (data?.listings || []).filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.title || '').toLowerCase().includes(q) ||
      (item.uid || '').toLowerCase().includes(q) ||
      String(item.price || '').includes(q)
    );
  });

  const totalListingsCount = data?.pagination?.totalListings ?? data?.listings.length ?? 0;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 px-3 py-4 sm:px-6 sm:py-6">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-white leading-tight">Admin Dashboard</h1>
              <p className="text-[11px] text-zinc-400">Users, Logins & Price Manager</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadDashboard(usersPage, listingsPage)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Site
            </Link>
          </div>
        </div>

        {/* Error / Access Denied */}
        {error && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-2xl p-4 flex items-start gap-2.5 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Access Restricted</p>
              <p className="text-xs text-rose-200/80 mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {/* Stats Grid */}
        {data && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <Users className="w-3.5 h-3.5 text-amber-400" /> Total Users
                </div>
                <p className="text-xl font-extrabold text-white mt-1">{data.stats.totalUsers}</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <UserPlus className="w-3.5 h-3.5 text-emerald-400" /> New (24h)
                </div>
                <p className="text-xl font-extrabold text-emerald-400 mt-1">{data.stats.newToday}</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <Activity className="w-3.5 h-3.5 text-sky-400" /> Logins (24h)
                </div>
                <p className="text-xl font-extrabold text-sky-400 mt-1">{data.stats.loggedInToday}</p>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" /> Active Deals
                </div>
                <p className="text-xl font-extrabold text-amber-400 mt-1">
                  {data.stats.activeDeals}
                  {data.stats.pendingComplaints > 0 && (
                    <span className="text-[11px] text-rose-400 font-semibold ml-1.5">
                      ({data.stats.pendingComplaints} open)
                    </span>
                  )}
                </p>
              </div>
            </div>

            {!data.hasLoginTracking && (
              <div className="bg-amber-500/10 border border-amber-500/30 text-amber-200 rounded-xl p-3 text-xs">
                Note: Add <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in Vercel Environment Variables to see exact login timestamps and emails.
              </div>
            )}

            {/* Tabs */}
            <div className="grid grid-cols-3 gap-1.5 bg-zinc-900 p-1.5 rounded-2xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setTab('logins')}
                className={`py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  tab === 'logins' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Logins ({data.recentLogins.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('new')}
                className={`py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  tab === 'new' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                New Users ({data.newestUsers.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('prices')}
                className={`py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  tab === 'prices' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Manage Prices ({totalListingsCount})
              </button>
            </div>

            {/* Manage Prices Tab */}
            {tab === 'prices' ? (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by ID title, UID, or price..."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/50"
                  />
                </div>

                {priceError && (
                  <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl p-3 text-xs">
                    {priceError}
                  </div>
                )}

                <div className="space-y-2.5">
                  {filteredListings.length === 0 ? (
                    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-400">
                      No listings match your search.
                    </div>
                  ) : (
                    filteredListings.map((item) => {
                      const isSaving = savingId === item.id;
                      const isSaved = savedId === item.id;
                      const draftVal = priceDrafts[item.id] ?? '';
                      const isChanged = Number(draftVal) !== Number(item.price || 0);

                      return (
                        <div
                          key={item.id}
                          className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-white line-clamp-2">
                                {item.title || 'Untitled ID'}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-zinc-400">
                                {item.uid && <span>UID: {item.uid}</span>}
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    item.status === 'sold'
                                      ? 'bg-rose-500/15 text-rose-300'
                                      : 'bg-emerald-500/15 text-emerald-300'
                                  }`}
                                >
                                  {item.status || 'available'}
                                </span>
                              </div>
                            </div>
                            <span className="text-xs font-extrabold text-amber-400 shrink-0">
                              ₹{(item.price || 0).toLocaleString('en-IN')}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-zinc-400">
                                ₹
                              </span>
                              <input
                                type="number"
                                min={1}
                                step={1}
                                value={draftVal}
                                onChange={(e) =>
                                  setPriceDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                                }
                                className="w-full bg-zinc-950 border border-zinc-700 rounded-xl pl-7 pr-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                              />
                            </div>
                            <button
                              type="button"
                              disabled={isSaving || !isChanged}
                              onClick={() => handleSavePrice(item.id)}
                              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition cursor-pointer disabled:opacity-50 ${
                                isSaved
                                  ? 'bg-emerald-500 text-zinc-950'
                                  : 'bg-amber-400 hover:bg-amber-300 text-zinc-950'
                              }`}
                            >
                              {isSaved ? (
                                <>
                                  <Check className="w-3.5 h-3.5" /> Saved
                                </>
                              ) : isSaving ? (
                                'Saving...'
                              ) : (
                                'Save Price'
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {(listingsPage > 1 || data.pagination?.hasMoreListings) && (
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={listingsPage <= 1 || loading}
                      onClick={() => setListingsPage((p) => Math.max(1, p - 1))}
                      className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-200 disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    <span className="text-xs text-zinc-400">Page {listingsPage}</span>
                    <button
                      type="button"
                      disabled={!data.pagination?.hasMoreListings || loading}
                      onClick={() => setListingsPage((p) => p + 1)}
                      className="px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* User List */
              <div className="space-y-2">
                {activeList.length === 0 ? (
                  <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-xs text-zinc-400">
                    No users found in this list yet.
                  </div>
                ) : (
                  activeList.map((u) => (
                    <div
                      key={u.id}
                      className="bg-zinc-900 border border-zinc-800 rounded-2xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-white truncate">@{u.username}</p>
                          {u.role === 'admin' && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300">
                              Admin
                            </span>
                          )}
                        </div>
                        {u.email && <p className="text-xs text-zinc-400 truncate mt-0.5">{u.email}</p>}
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-[11px] font-semibold text-emerald-400">
                          {tab === 'logins' ? formatTime(u.last_sign_in_at) : formatTime(u.created_at)}
                        </p>
                        <p className="text-[10px] text-zinc-500 mt-0.5">
                          {tab === 'logins' ? 'Last Login' : 'Joined'}
                        </p>
                      </div>
                    </div>
                  ))
                )}

                {(usersPage > 1 || data.pagination?.hasMoreUsers) && (
                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      disabled={usersPage <= 1 || loading}
                      onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                      className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-200 disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    <span className="text-xs text-zinc-400">Page {usersPage}</span>
                    <button
                      type="button"
                      disabled={!data.pagination?.hasMoreUsers || loading}
                      onClick={() => setUsersPage((p) => p + 1)}
                      className="px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {loading && !data && !error && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center text-xs text-zinc-400">
            Loading admin dashboard...
          </div>
        )}
      </div>
    </main>
  );
}