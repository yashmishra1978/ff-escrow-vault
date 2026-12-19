'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { RefreshCw, ShieldCheck, Users, UserPlus, Activity, ArrowLeft, AlertTriangle } from 'lucide-react';

type DashboardUser = {
  id: string;
  email: string;
  username: string;
  role: string;
  created_at: string | null;
  last_sign_in_at: string | null;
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
  recentLogins: DashboardUser[];
  newestUsers: DashboardUser[];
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
  const [tab, setTab] = useState<'logins' | 'new'>('logins');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/dashboard', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to load admin dashboard.');
        setData(null);
      } else {
        setData(json);
      }
    } catch {
      setError('Network error while loading dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeList = tab === 'logins' ? data?.recentLogins || [] : data?.newestUsers || [];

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
              <p className="text-[11px] text-zinc-400">Live User & Login Activity</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadDashboard}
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
            <div className="grid grid-cols-2 gap-2 bg-zinc-900 p-1.5 rounded-2xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setTab('logins')}
                className={`py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  tab === 'logins' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Recent Logins ({data.recentLogins.length})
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
            </div>

            {/* User List */}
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
            </div>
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