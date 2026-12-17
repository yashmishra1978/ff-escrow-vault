import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import nodemailer from 'nodemailer';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const FROM_EMAIL = (
  process.env.RESEND_FROM_EMAIL || 'FF Escrow <onboarding@resend.dev>'
).trim();

const HAS_VERIFIED_RESEND_DOMAIN =
  Boolean(process.env.RESEND_API_KEY) &&
  !/onboarding@resend\.dev/i.test(FROM_EMAIL);

const DEFAULT_SITE_URL = 'https://ff-escrow-vault.vercel.app';

const KNOWN_EVENTS = new Set([
  'listing_submitted',
  'listing_approved',
  'listing_rejected',
  'offer_created',
  'offer_countered',
  'offer_accepted',
  'escrow_step_updated',
  'new_message',
]);

function escapeHtml(val: unknown): string {
  const a = String.fromCharCode(38);
  return String(val ?? '')
    .replace(/&/g, a + 'amp;')
    .replace(/</g, a + 'lt;')
    .replace(/>/g, a + 'gt;')
    .replace(/"/g, a + 'quot;')
    .replace(/'/g, a + '#39;');
}

function cleanStr(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function cleanSubject(val: string): string {
  return val.replace(/[\r\n]+/g, ' ').trim().slice(0, 180);
}

function isValidEmail(val: unknown): val is string {
  return (
    typeof val === 'string' &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())
  );
}

function toMoney(val: unknown): string {
  return Math.round(Number(val) || 0).toLocaleString('en-IN');
}

function resolveSiteUrl(requestUrl: string): string {
  const configured = cleanStr(process.env.NEXT_PUBLIC_SITE_URL);
  if (configured && /^https:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  try {
    const parsed = new URL(requestUrl);
    if (
      parsed.hostname === 'ff-escrow-vault.vercel.app' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    ) {
      return parsed.origin;
    }
  } catch {
    // Fallback below
  }
  return DEFAULT_SITE_URL;
}

function wrapEmail(title: string, bodyHtml: string, siteUrl: string) {
  const safeHref = /^https?:\/\//i.test(siteUrl) ? siteUrl : DEFAULT_SITE_URL;
  return `
    <div style="background:#0c0c0e;color:#f4f4f5;font-family:Arial,sans-serif;padding:24px;border-radius:12px;max-width:560px;margin:auto;border:1px solid #27272a;">
      <div style="font-size:12px;letter-spacing:1.5px;color:#facc15;font-weight:bold;text-transform:uppercase;">FF ESCROW MARKETPLACE</div>
      <h2 style="margin:10px 0 14px;color:#ffffff;font-size:20px;">${escapeHtml(title)}</h2>
      <div style="color:#d4d4d8;font-size:14px;line-height:1.6;">${bodyHtml}</div>
      <div style="margin-top:22px;">
        <a href="${escapeHtml(safeHref)}" style="background:#facc15;color:#09090b;text-decoration:none;padding:11px 20px;border-radius:8px;font-weight:bold;font-size:14px;display:inline-block;">
          Open Marketplace & Deal Room
        </a>
      </div>
      <p style="margin-top:24px;font-size:11px;color:#71717a;">Protected by 2-Step Platform Escrow. Never share credentials outside the official Deal Room.</p>
    </div>
  `;
}

function getAdminClient() {
  const supabaseUrl = cleanStr(
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  );
  const serviceKey = cleanStr(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!supabaseUrl || !serviceKey) return null;
  return createAdminClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let payload: Record<string, unknown>;
    try {
      payload = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const event = cleanStr(payload.event);
    const listingId = cleanStr(payload.listingId);
    const dealId = cleanStr(payload.dealId);
    const text = cleanStr(payload.text).slice(0, 200);
    const reason = cleanStr(payload.reason).slice(0, 400);

    if (!KNOWN_EVENTS.has(event)) {
      return NextResponse.json({ error: 'Invalid event' }, { status: 400 });
    }

    // Authoritative admin check via DB RPC (fallback to profiles.role only if RPC errors)
    let isAdmin = false;
    const { data: rpcAdmin, error: rpcErr } = await supabase.rpc('is_admin');
    if (!rpcErr) {
      isAdmin = rpcAdmin === true;
    } else {
      const { data: callerProfile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();
      isAdmin = callerProfile?.role === 'admin';
    }

    const siteUrl = resolveSiteUrl(request.url);
    const adminEmail = cleanStr(
      process.env.ADMIN_NOTIFY_EMAIL || process.env.ADMIN_EMAIL
    );
    const smtpUser = cleanStr(process.env.SMTP_USER);
    const smtpPass = cleanStr(process.env.SMTP_PASS).replace(/\s+/g, '');
    const hasSmtp = Boolean(smtpUser && smtpPass);

    if (!resend && !hasSmtp) {
      return NextResponse.json({ ok: true, skipped: 'No mailer configured' });
    }

    const smtpTransporter = hasSmtp
      ? nodemailer.createTransport({
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          auth: { user: smtpUser, pass: smtpPass },
        })
      : null;

    const sendMail = async (
      to: (string | undefined | null)[] | string,
      subject: string,
      html: string
    ) => {
      const raw = Array.isArray(to) ? to : [to];
      const seen = new Set<string>();
      const recipients: string[] = [];
      for (const item of raw) {
        if (isValidEmail(item)) {
          const normalized = item.trim();
          const key = normalized.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            recipients.push(normalized);
          }
        }
      }
      if (recipients.length === 0) return;

      const safeSubject = cleanSubject(subject);

      // Prefer Resend only when a verified custom domain is configured
      if (HAS_VERIFIED_RESEND_DOMAIN && resend) {
        try {
          const { error } = await resend.emails.send({
            from: FROM_EMAIL,
            to: recipients,
            subject: safeSubject,
            html,
          });
          if (!error) return;
          console.error('Resend delivery error:', error.message || error);
        } catch (err) {
          console.error('Resend delivery notice:', err);
        }
      }

      // Fallback/primary for arbitrary buyer & seller emails via Gmail SMTP
      if (smtpTransporter) {
        try {
          await smtpTransporter.sendMail({
            from: `YashMishra Escrow <${smtpUser}>`,
            to: recipients,
            subject: safeSubject,
            html,
          });
          return;
        } catch (err) {
          console.error('SMTP delivery error:', err);
        }
      }

      // Last resort: Resend test sender (delivers only to Resend account owner)
      if (resend && !HAS_VERIFIED_RESEND_DOMAIN) {
        try {
          const { error } = await resend.emails.send({
            from: FROM_EMAIL,
            to: recipients,
            subject: safeSubject,
            html,
          });
          if (error) {
            console.error('Resend fallback error:', error.message || error);
          }
        } catch (err) {
          console.error('Resend fallback notice:', err);
        }
      }
    };

    const adminClient = getAdminClient();
    const emailCache = new Map<string, string>();
    const resolveUserEmail = async (
      uid: string | null | undefined
    ): Promise<string> => {
      if (!uid) return '';
      if (emailCache.has(uid)) return emailCache.get(uid) || '';
      if (uid === user.id && isValidEmail(user.email)) {
        const selfEmail = user.email.trim();
        emailCache.set(uid, selfEmail);
        return selfEmail;
      }
      if (!adminClient) return '';
      try {
        const { data, error } = await adminClient.auth.admin.getUserById(uid);
        if (!error && isValidEmail(data?.user?.email)) {
          const resolved = data.user.email.trim();
          emailCache.set(uid, resolved);
          return resolved;
        }
      } catch (err) {
        console.error('User email lookup error:', err);
      }
      emailCache.set(uid, '');
      return '';
    };

    if (event === 'listing_submitted') {
      if (!listingId) {
        return NextResponse.json({ error: 'Missing listingId' }, { status: 400 });
      }
      const { data: listing } = await supabase
        .from('listings')
        .select('*, seller:profiles(id, username, avatar_url, role, created_at)')
        .eq('id', listingId)
        .maybeSingle();

      if (!listing) {
        return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
      }
      if (listing.seller_id !== user.id && !isAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      if (adminEmail) {
        await sendMail(
          adminEmail,
          `[Admin Approval] New FF ID Submitted - UID ${listing.ff_uid} (Rs.${toMoney(listing.price)})`,
          wrapEmail(
            'New Listing Awaiting Your Approval',
            `<p>Seller <strong>${escapeHtml(listing.seller?.username || 'User')}</strong> submitted a new Free Fire account:</p>
             <ul>
               <li><strong>Title:</strong> ${escapeHtml(listing.title)}</li>
               <li><strong>FF UID:</strong> ${escapeHtml(listing.ff_uid)}</li>
               <li><strong>Asking Price:</strong> Rs.${toMoney(listing.price)}</li>
             </ul>
             <p>Open your Admin Panel to approve or reject this listing.</p>`,
            siteUrl
          )
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (event === 'listing_approved' || event === 'listing_rejected') {
      if (!isAdmin) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      if (!listingId) {
        return NextResponse.json({ error: 'Missing listingId' }, { status: 400 });
      }
      const db = adminClient || supabase;
      const { data: listing } = await db
        .from('listings')
        .select('*, seller:profiles(id, username, avatar_url, role, created_at)')
        .eq('id', listingId)
        .maybeSingle();

      if (!listing) {
        return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
      }

      const sellerEmail = await resolveUserEmail(listing.seller_id);
      if (sellerEmail) {
        const isApproved = event === 'listing_approved';
        await sendMail(
          sellerEmail,
          isApproved
            ? `Your FF ID (UID ${listing.ff_uid}) is Now LIVE!`
            : `Update on Your FF ID Submission (UID ${listing.ff_uid})`,
          wrapEmail(
            isApproved ? 'Listing Approved & Published' : 'Listing Rejected by Admin',
            isApproved
              ? `<p>Great news! Your account <strong>${escapeHtml(listing.title)}</strong> (UID: ${escapeHtml(listing.ff_uid)}) is now live on the marketplace at <strong>Rs.${toMoney(listing.price)}</strong>.</p>`
              : `<p>Your listing <strong>${escapeHtml(listing.title)}</strong> was not approved.</p>
                 <p><strong>Reason:</strong> ${escapeHtml(reason || 'Incomplete vault details or invalid UID.')}</p>`,
            siteUrl
          )
        );
      }
      return NextResponse.json({ ok: true });
    }

    // Remaining events are deal-scoped
    if (!dealId) {
      return NextResponse.json({ error: 'Missing dealId' }, { status: 400 });
    }

    const { data: deal } = await supabase
      .from('deals')
      .select(
        '*, listing:listings(*), buyer:profiles!deals_buyer_id_fkey(id, username, avatar_url, role, created_at), seller:profiles!deals_seller_id_fkey(id, username, avatar_url, role, created_at)'
      )
      .eq('id', dealId)
      .maybeSingle();

    if (!deal) {
      return NextResponse.json({ error: 'Deal not found' }, { status: 404 });
    }

    const isBuyer = user.id === deal.buyer_id;
    const isSeller = user.id === deal.seller_id;
    if (!isBuyer && !isSeller && !isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (event === 'offer_created' && !isBuyer && !isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const [buyerEmail, sellerEmail] = await Promise.all([
      resolveUserEmail(deal.buyer_id),
      resolveUserEmail(deal.seller_id),
    ]);
    const uid = deal.listing?.ff_uid || 'Account';

    if (event === 'offer_created' && sellerEmail) {
      await sendMail(
        sellerEmail,
        `New Offer Rs.${toMoney(deal.offer_amount)} on UID ${uid}`,
        wrapEmail(
          'You Received a New Offer!',
          `<p>Buyer <strong>${escapeHtml(deal.buyer?.username || 'Buyer')}</strong> placed an offer on <strong>${escapeHtml(deal.listing?.title)}</strong>:</p>
           <ul>
             <li><strong>Offer Amount:</strong> Rs.${toMoney(deal.offer_amount)}</li>
             <li><strong>Admin Commission:</strong> -Rs.${toMoney(Number(deal.offer_amount) - Number(deal.seller_payout))}</li>
             <li><strong>Your Net Payout:</strong> <span style="color:#22c55e;font-weight:bold;">Rs.${toMoney(deal.seller_payout)}</span></li>
           </ul>
           <p>Open My Deals to Accept, Counter, or Chat in the Deal Room.</p>`,
          siteUrl
        )
      );
    }

    if (event === 'offer_countered') {
      const targets = isSeller
        ? [buyerEmail]
        : isBuyer
          ? [sellerEmail]
          : [buyerEmail, sellerEmail];
      await sendMail(
        targets,
        `Counter Offer Rs.${toMoney(deal.offer_amount)} - UID ${uid}`,
        wrapEmail(
          'New Counter Offer in Deal Room',
          `<p>The offer for <strong>${escapeHtml(deal.listing?.title)}</strong> has been updated to <strong>Rs.${toMoney(deal.offer_amount)}</strong>.</p>
           <p>Buyer Total: <strong>Rs.${toMoney(deal.buyer_total)}</strong> | Seller Payout: <strong>Rs.${toMoney(deal.seller_payout)}</strong></p>`,
          siteUrl
        )
      );
    }

    if (event === 'offer_accepted') {
      await sendMail(
        [buyerEmail, sellerEmail, adminEmail],
        `Offer ACCEPTED (Rs.${toMoney(deal.offer_amount)}) - Step 1 Escrow Started`,
        wrapEmail(
          'Offer Accepted! Escrow Step 1 Active',
          `<p>The deal for <strong>${escapeHtml(deal.listing?.title)}</strong> (UID: ${escapeHtml(uid)}) is locked at <strong>Rs.${toMoney(deal.offer_amount)}</strong>.</p>
           <p><strong>Step 1 of 2 - Platform Binding Transfer:</strong> Open the Deal Room now to follow the binding email & OTP transfer checklist.</p>`,
          siteUrl
        )
      );
    }

    if (event === 'escrow_step_updated') {
      const isComplete = deal.status === 'completed';
      await sendMail(
        [buyerEmail, sellerEmail, adminEmail],
        isComplete
          ? `Deal COMPLETED - Payout Released for UID ${uid}`
          : `Escrow Step ${deal.escrow_step} of 2 Active - UID ${uid}`,
        wrapEmail(
          isComplete
            ? 'Escrow Completed & Finalized'
            : `Moved to Escrow Step ${deal.escrow_step} of 2`,
          isComplete
            ? `<p>The transfer for <strong>${escapeHtml(deal.listing?.title)}</strong> is complete. Seller payout of <strong>Rs.${toMoney(deal.seller_payout)}</strong> is cleared for release.</p>`
            : `<p>Your deal for <strong>${escapeHtml(deal.listing?.title)}</strong> has advanced to <strong>Step ${deal.escrow_step} of 2</strong>. Open the Deal Room to view the next instructions.</p>`,
          siteUrl
        )
      );
    }

    if (event === 'new_message') {
      const targets = isSeller
        ? [buyerEmail]
        : isBuyer
          ? [sellerEmail]
          : [buyerEmail, sellerEmail];
      await sendMail(
        targets,
        `New Deal Room Message - UID ${uid}`,
        wrapEmail(
          'New Message in Your Deal Room',
          `<p>You have a new message regarding <strong>${escapeHtml(deal.listing?.title)}</strong>:</p>
           <blockquote style="border-left:3px solid #facc15;padding-left:12px;color:#ffffff;">${escapeHtml(text)}</blockquote>`,
          siteUrl
        )
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Notify API error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}