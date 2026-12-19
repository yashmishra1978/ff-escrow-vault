import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';

async function getAdminContext() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !anonKey) {
    return { error: NextResponse.json({ error: 'Server configuration missing.' }, { status: 500 }) };
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(supabaseUrl, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {},
    },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: NextResponse.json({ error: 'Unauthorized. Please log in.' }, { status: 401 }) };
  }

  let isAdmin = false;
  const adminEmail = (process.env.ADMIN_NOTIFY_EMAIL || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (adminEmail && user.email?.toLowerCase() === adminEmail) {
    isAdmin = true;
  }

  if (!isAdmin) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    if (profile?.role === 'admin') {
      isAdmin = true;
    }
  }

  if (!isAdmin) {
    return { error: NextResponse.json({ error: 'Access denied. Admin only.' }, { status: 403 }) };
  }

  const dbClient = serviceKey
    ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    : supabase;

  return { dbClient, hasServiceKey: Boolean(serviceKey) };
}

export async function GET(req: Request) {
  try {
    const ctx = await getAdminContext();
    if ('error' in ctx) return ctx.error;
    const { dbClient, hasServiceKey } = ctx;

    const { searchParams } = new URL(req.url);
    const usersPage = Math.max(1, Number(searchParams.get('usersPage')) || 1);
    const listingsPage = Math.max(1, Number(searchParams.get('listingsPage')) || 1);
    const usersPerPage = 100;
    const listingsPerPage = 50;

    const { data: profilesData, count: totalProfilesCount } = await dbClient
      .from('profiles')
      .select('id, username, role, created_at', { count: 'exact' });

    const profileMap = new Map<string, { username: string | null; role: string | null; created_at: string | null }>();
    for (const p of profilesData || []) {
      profileMap.set(p.id, {
        username: p.username || null,
        role: p.role || null,
        created_at: p.created_at || null,
      });
    }

    let usersList: Array<{
      id: string;
      email: string;
      username: string;
      role: string;
      created_at: string | null;
      last_sign_in_at: string | null;
    }> = [];
    let hasLoginTracking = false;
    let hasMoreUsers = false;

    if (hasServiceKey) {
      const { data: authUsersData, error: listErr } = await dbClient.auth.admin.listUsers({
        page: usersPage,
        perPage: usersPerPage,
      });
      if (!listErr && authUsersData?.users) {
        hasLoginTracking = true;
        hasMoreUsers = authUsersData.users.length === usersPerPage;
        usersList = authUsersData.users.map((u) => {
          const prof = profileMap.get(u.id);
          return {
            id: u.id,
            email: u.email || 'No email',
            username: prof?.username || u.email?.split('@')[0] || 'User',
            role: prof?.role || 'user',
            created_at: u.created_at || prof?.created_at || null,
            last_sign_in_at: u.last_sign_in_at || null,
          };
        });
      }
    }

    if (!hasLoginTracking) {
      const allProfiles = profilesData || [];
      const start = (usersPage - 1) * usersPerPage;
      hasMoreUsers = start + usersPerPage < allProfiles.length;
      usersList = allProfiles.slice(start, start + usersPerPage).map((p) => ({
        id: p.id,
        email: '',
        username: p.username || 'User',
        role: p.role || 'user',
        created_at: p.created_at || null,
        last_sign_in_at: null,
      }));
    }

    const fromIdx = (listingsPage - 1) * listingsPerPage;
    const toIdx = fromIdx + listingsPerPage - 1;

    const [dealsRes, complaintsRes, listingsRes] = await Promise.all([
      dbClient
        .from('deals')
        .select('id', { count: 'exact', head: true })
        .in('status', ['pending_offer', 'countered', 'accepted']),
      dbClient
        .from('customer_complaints')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending'),
      dbClient
        .from('listings')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(fromIdx, toIdx),
    ]);

    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const newTodayCount = usersList.filter((u) => u.created_at && now - new Date(u.created_at).getTime() <= oneDayMs).length;
    const loggedInTodayCount = usersList.filter(
      (u) => u.last_sign_in_at && now - new Date(u.last_sign_in_at).getTime() <= oneDayMs
    ).length;

    const recentLogins = [...usersList]
      .filter((u) => u.last_sign_in_at)
      .sort((a, b) => new Date(b.last_sign_in_at!).getTime() - new Date(a.last_sign_in_at!).getTime());

    const newestUsers = [...usersList].sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );

    const totalListings = listingsRes.count || 0;

    return NextResponse.json({
      hasLoginTracking,
      stats: {
        totalUsers: totalProfilesCount || usersList.length,
        newToday: newTodayCount,
        loggedInToday: loggedInTodayCount,
        activeDeals: dealsRes.count || 0,
        pendingComplaints: complaintsRes.count || 0,
      },
      pagination: {
        usersPage,
        hasMoreUsers,
        listingsPage,
        totalListings,
        hasMoreListings: toIdx + 1 < totalListings,
      },
      recentLogins,
      newestUsers,
      listings: (listingsRes.data || []).map((row: Record<string, unknown>) => ({
        id: String(row.id || ''),
        title: String(row.title || row.caption || 'Untitled ID'),
        uid: String(row.uid || row.game_uid || row.ff_uid || ''),
        price: typeof row.price === 'number' ? row.price : Number(row.price) || 0,
        status: String(row.status || 'available'),
        created_at: typeof row.created_at === 'string' ? row.created_at : null,
      })),
    });
  } catch (err) {
    console.error('Admin dashboard API error:', err);
    return NextResponse.json({ error: 'Failed to load dashboard data.' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await getAdminContext();
    if ('error' in ctx) return ctx.error;
    const { dbClient } = ctx;

    const body = await req.json();
    const listingId = typeof body?.listingId === 'string' ? body.listingId.trim() : '';
    const rawPrice = Number(body?.price);

    if (!listingId) {
      return NextResponse.json({ error: 'Missing listing ID.' }, { status: 400 });
    }
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
      return NextResponse.json({ error: 'Please enter a valid price greater than 0.' }, { status: 400 });
    }

    const newPrice = Math.round(rawPrice);

    const { data, error } = await dbClient
      .from('listings')
      .update({ price: newPrice })
      .eq('id', listingId)
      .select('id, price')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message || 'Failed to update price.' }, { status: 500 });
    }

    return NextResponse.json({ success: true, listing: data });
  } catch (err) {
    console.error('Admin price update error:', err);
    return NextResponse.json({ error: 'Failed to update listing price.' }, { status: 500 });
  }
}