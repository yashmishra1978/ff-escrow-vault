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

function shortRef(id: unknown): string {
  const s = cleanStr(id);
  return s ? s.slice(0, 8).toUpperCase() : '';
}

function timeNowIST(): string {
  return new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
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

function buildSimpleEmail(params: {
  badge: string;
  headline: string;
  purpose: string;
  messageLabel?: string;
  messageText?: string;
  highlight?: boolean;
  rows: Array<{ label: string; value: string }>;
  nextStep?: string;
  siteUrl: string;
  ctaLabel?: string;
}): string {
  const safeHref = /^https?:\/\//i.test(params.siteUrl)
    ? params.siteUrl
    : DEFAULT_SITE_URL;

  const rowsHtml = params.rows
    .filter((r) => cleanStr(r.value))
    .map(
      (r) => `
      <tr>
        <td style="padding:7px 0;color:#cbb26a;font-size:12px;font-weight:600;width:34%;vertical-align:top;">${escapeHtml(r.label)}</td>
        <td style="padding:7px 0;color:#f5f0e1;font-size:13px;word-break:break-word;">${escapeHtml(r.value)}</td>
      </tr>`
    )
    .join('');

  const msgBoxStyle = params.highlight
    ? 'padding:13px 15px;background:#f5c518;border:2px solid #fff3b0;border-radius:8px;font-size:15px;font-weight:700;color:#0b0b0d;line-height:1.5;white-space:pre-line;'
    : 'padding:12px 14px;background:#1b180e;border:1px solid rgba(212,175,55,0.45);border-radius:8px;font-size:14px;color:#ffffff;line-height:1.5;white-space:pre-line;';

  return `
  <div style="background:#0b0b0d;padding:20px 12px;font-family:Arial,Helvetica,sans-serif;color:#f5f0e1;">
    <div style="max-width:500px;margin:0 auto;background:#131210;border:1px solid #d4af37;border-radius:12px;overflow:hidden;">
      <div style="padding:18px 20px;border-bottom:1px solid #2a2415;">
        <div style="display:inline-block;background:${params.highlight ? '#f5c518' : '#d4af37'};color:#0b0b0d;font-size:10px;font-weight:700;padding:4px 10px;border-radius:999px;letter-spacing:0.6px;text-transform:uppercase;">${escapeHtml(params.badge)}</div>
        <h2 style="margin:12px 0 6px;font-size:18px;color:#f7df8b;line-height:1.35;">${escapeHtml(params.headline)}</h2>
        <p style="margin:0;font-size:13px;color:#d4d4d8;line-height:1.5;"><strong style="color:#f5f0e1;">Why you got this email:</strong> ${escapeHtml(params.purpose)}</p>
      </div>
      <div style="padding:16px 20px;">
        ${
          params.messageText
            ? `<div style="margin-bottom:16px;">
                 <div style="font-size:11px;font-weight:700;color:#cbb26a;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">${escapeHtml(params.messageLabel || 'Message')}</div>
                 <div style="${msgBoxStyle}">${escapeHtml(params.messageText)}</div>
               </div>`
            : ''
        }
        <table style="width:100%;border-collapse:collapse;">
          ${rowsHtml}
        </table>
        ${
          params.nextStep
            ? `<div style="margin-top:14px;padding:10px 12px;background:#1a1a1d;border-left:3px solid #d4af37;border-radius:6px;font-size:12px;color:#e4e4e7;line-height:1.5;"><strong>Next step:</strong> ${escapeHtml(params.nextStep)}</div>`
            : ''
        }
        <div style="margin-top:18px;text-align:center;">
          <a href="${escapeHtml(safeHref)}" style="display:inline-block;background:#d4af37;color:#0b0b0d;text-decoration:none;font-size:12px;font-weight:700;padding:10px 20px;border-radius:8px;">${escapeHtml(params.ctaLabel || 'OPEN DEAL ROOM')}</a>
        </div>
        <p style="margin:14px 0 0;font-size:11px;color:#71717a;text-align:center;">Keep all payments and credentials inside FF Escrow Vault.</p>
      </div>
    </div>
  </div>`;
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
    const text = cleanStr(payload.text).slice(0, 400);
    const reason = cleanStr(payload.reason).slice(0, 400);

    if (!KNOWN_EVENTS.has(event)) {
      return NextResponse.json({ error: 'Invalid event' }, { status: 400 });
    }

    // Admin alerts for new submissions are delivered by DB webhook (/api/notify-admin)
    if (event === 'listing_submitted') {
      return NextResponse.json({ ok: true, skipped: 'handled by admin webhook' });
    }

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
    const timeIST = `${timeNowIST()} IST`;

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

    // Always exclude the authenticated caller so sender never gets their own email back
    const sendMail = async (
      to: (string | undefined | null)[] | string,
      subject: string,
      html: string,
      extraExclude: (string | undefined | null)[] = []
    ) => {
      const blocked = new Set<string>();
      for (const ex of [user.email, ...extraExclude]) {
        if (typeof ex === 'string' && ex.trim()) {
          blocked.add(ex.trim().toLowerCase());
        }
      }

      const raw = Array.isArray(to) ? to : [to];
      const seen = new Set<string>();
      const recipients: string[] = [];
      for (const item of raw) {
        if (isValidEmail(item)) {
          const normalized = item.trim();
          const key = normalized.toLowerCase();
          if (!blocked.has(key) && !seen.has(key)) {
            seen.add(key);
            recipients.push(normalized);
          }
        }
      }
      if (recipients.length === 0) return;

      const safeSubject = cleanSubject(subject);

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

      if (smtpTransporter) {
        try {
          await smtpTransporter.sendMail({
            from: `FF Escrow Vault <${smtpUser}>`,
            to: recipients,
            subject: safeSubject,
            html,
          });
          return;
        } catch (err) {
          console.error('SMTP delivery error:', err);
        }
      }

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

    // Listing approved / rejected -> email Seller only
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
      if (sellerEmail && listing.seller_id !== user.id) {
        const isApproved = event === 'listing_approved';
        await sendMail(
          sellerEmail,
          isApproved
            ? `Listing Approved: UID ${listing.ff_uid} is now live`
            : `Listing Update: UID ${listing.ff_uid} was not approved`,
          buildSimpleEmail({
            badge: isApproved ? 'LISTING LIVE' : 'LISTING REJECTED',
            headline: isApproved
              ? 'Your Free Fire ID is now live'
              : 'Your listing needs attention',
            purpose: isApproved
              ? 'Admin approved your listing, so buyers can now view it and place offers.'
              : 'Admin did not approve your listing. See the reason below.',
            messageLabel: isApproved ? undefined : 'Admin Reason',
            messageText: isApproved
              ? undefined
              : reason || 'Incomplete vault details or invalid UID.',
            highlight: !isApproved,
            rows: [
              { label: 'Listing', value: String(listing.title || '') },
              { label: 'FF UID', value: String(listing.ff_uid || '') },
              { label: 'Price', value: `Rs.${toMoney(listing.price)}` },
              { label: 'Time', value: timeIST },
            ],
            nextStep: isApproved
              ? 'You will get an email when a buyer places an offer.'
              : 'Update your details and submit again if needed.',
            siteUrl,
            ctaLabel: 'OPEN MARKETPLACE',
          }),
          [adminEmail]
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

    const uid = String(deal.listing?.ff_uid || 'Account');
    const listingTitle = String(deal.listing?.title || 'Free Fire ID');
    const buyerName = String(deal.buyer?.username || 'Buyer');
    const sellerName = String(deal.seller?.username || 'Seller');
    const ref = shortRef(deal.id);
    const commission = Math.max(
      0,
      Number(deal.offer_amount || 0) - Number(deal.seller_payout || 0)
    );

    if (event === 'offer_created') {
      if (deal.seller_id !== user.id) {
        await sendMail(
          sellerEmail,
          `New Offer Rs.${toMoney(deal.offer_amount)} on UID ${uid} (${ref})`,
          buildSimpleEmail({
            badge: 'NEW OFFER',
            headline: `${buyerName} placed an offer`,
            purpose: `Buyer ${buyerName} made an offer on your Free Fire ID listing.`,
            rows: [
              { label: 'From', value: `${buyerName} (buyer)` },
              { label: 'Listing', value: listingTitle },
              { label: 'FF UID', value: uid },
              { label: 'Offer Amount', value: `Rs.${toMoney(deal.offer_amount)}` },
              { label: 'Admin Commission', value: `-Rs.${toMoney(commission)}` },
              { label: 'Your Net Payout', value: `Rs.${toMoney(deal.seller_payout)}` },
              { label: 'Deal Ref', value: ref },
              { label: 'Time', value: timeIST },
            ],
            nextStep: 'Open My Deals to accept, send a counter offer, or message the buyer.',
            siteUrl,
          }),
          [buyerEmail]
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (event === 'offer_countered') {
      const sendToBuyer = async () => {
        if (deal.buyer_id === user.id) return;
        await sendMail(
          buyerEmail,
          `Counter Offer Rs.${toMoney(deal.offer_amount)} - UID ${uid} (${ref})`,
          buildSimpleEmail({
            badge: 'COUNTER OFFER',
            headline: `New counter offer: Rs.${toMoney(deal.offer_amount)}`,
            purpose: `${isSeller ? `${sellerName} (seller)` : 'Admin'} updated the offer price for this deal.`,
            rows: [
              { label: 'From', value: isSeller ? `${sellerName} (seller)` : 'ADMIN' },
              { label: 'Listing', value: listingTitle },
              { label: 'FF UID', value: uid },
              { label: 'Updated Offer', value: `Rs.${toMoney(deal.offer_amount)}` },
              { label: 'Your Payable Total', value: `Rs.${toMoney(deal.buyer_total)}` },
              { label: 'Deal Ref', value: ref },
              { label: 'Time', value: timeIST },
            ],
            nextStep: 'Open the Deal Room to accept this price or reply.',
            siteUrl,
          }),
          isSeller ? [sellerEmail] : []
        );
      };

      const sendToSeller = async () => {
        if (deal.seller_id === user.id) return;
        await sendMail(
          sellerEmail,
          `Counter Offer Rs.${toMoney(deal.offer_amount)} - UID ${uid} (${ref})`,
          buildSimpleEmail({
            badge: 'COUNTER OFFER',
            headline: `New counter offer: Rs.${toMoney(deal.offer_amount)}`,
            purpose: `${isBuyer ? `${buyerName} (buyer)` : 'Admin'} updated the offer price for your listing.`,
            rows: [
              { label: 'From', value: isBuyer ? `${buyerName} (buyer)` : 'ADMIN' },
              { label: 'Listing', value: listingTitle },
              { label: 'FF UID', value: uid },
              { label: 'Updated Offer', value: `Rs.${toMoney(deal.offer_amount)}` },
              { label: 'Your Net Payout', value: `Rs.${toMoney(deal.seller_payout)}` },
              { label: 'Deal Ref', value: ref },
              { label: 'Time', value: timeIST },
            ],
            nextStep: 'Open the Deal Room to accept this price or reply.',
            siteUrl,
          }),
          isBuyer ? [buyerEmail] : []
        );
      };

      if (isBuyer) {
        await sendToSeller();
      } else if (isSeller) {
        await sendToBuyer();
      } else {
        await Promise.all([sendToBuyer(), sendToSeller()]);
      }
      return NextResponse.json({ ok: true });
    }

    if (event === 'offer_accepted') {
      const sendToBuyer = async () => {
        if (deal.buyer_id === user.id) return;
        await sendMail(
          buyerEmail,
          `Offer Accepted - Deposit Escrow for UID ${uid} (${ref})`,
          buildSimpleEmail({
            badge: 'OFFER ACCEPTED',
            headline: `Deal locked at Rs.${toMoney(deal.offer_amount)}`,
            purpose: `${isSeller ? `${sellerName} (seller)` : 'Admin'} accepted your offer. Step 1 Escrow is now open.`,
            rows: [
              { label: 'From', value: isSeller ? `${sellerName} (seller)` : 'ADMIN' },
              { label: 'Listing', value: listingTitle },
              { label: 'FF UID', value: uid },
              { label: 'Escrow Deposit', value: `Rs.${toMoney(deal.buyer_total)}` },
              { label: 'Deal Ref', value: ref },
              { label: 'Time', value: timeIST },
            ],
            nextStep: 'Open the Deal Room, pay the Escrow amount via UPI, and upload your screenshot.',
            siteUrl,
          }),
          isSeller ? [sellerEmail] : []
        );
      };

      const sendToSeller = async () => {
        if (deal.seller_id === user.id) return;
        await sendMail(
          sellerEmail,
          `Offer Accepted - Escrow Started for UID ${uid} (${ref})`,
          buildSimpleEmail({
            badge: 'OFFER ACCEPTED',
            headline: `Deal locked at Rs.${toMoney(deal.offer_amount)}`,
            purpose: `${isBuyer ? `${buyerName} (buyer)` : 'Admin'} accepted the offer. Step 1 Escrow is now open.`,
            rows: [
              { label: 'From', value: isBuyer ? `${buyerName} (buyer)` : 'ADMIN' },
              { label: 'Listing', value: listingTitle },
              { label: 'FF UID', value: uid },
              { label: 'Your Net Payout', value: `Rs.${toMoney(deal.seller_payout)}` },
              { label: 'Deal Ref', value: ref },
              { label: 'Time', value: timeIST },
            ],
            nextStep: 'Do NOT share login details yet. Wait for Admin to verify buyer payment first.',
            siteUrl,
          }),
          isBuyer ? [buyerEmail] : []
        );
      };

      if (isBuyer) {
        await sendToSeller();
      } else if (isSeller) {
        await sendToBuyer();
      } else {
        await Promise.all([sendToBuyer(), sendToSeller()]);
      }
      return NextResponse.json({ ok: true });
    }

    if (event === 'escrow_step_updated') {
      const isComplete = deal.status === 'completed';
      const senderLabel = isBuyer
        ? `${buyerName} (buyer)`
        : isSeller
          ? `${sellerName} (seller)`
          : 'ADMIN';

      const sendToBuyer = async () => {
        if (deal.buyer_id === user.id) return;
        await sendMail(
          buyerEmail,
          isComplete
            ? `Deal Completed - UID ${uid} (${ref})`
            : `Escrow Step ${deal.escrow_step} Active - UID ${uid} (${ref})`,
          buildSimpleEmail({
            badge: isComplete ? 'DEAL COMPLETED' : `ESCROW STEP ${deal.escrow_step}`,
            headline: isComplete
              ? 'Your deal is completed'
              : `Payment verified - Step ${deal.escrow_step} of 2 is active`,
            purpose: isComplete
              ? `${senderLabel} marked this deal as completed.`
              : `${senderLabel} updated your deal to Step ${deal.escrow_step} of 2.`,
            highlight: !isBuyer && !isSeller,
            rows: [
              { label: 'Updated By', value: senderLabel },
              { label: 'Listing', value: listingTitle },
              { label: 'FF UID', value: uid },
              { label: 'Deal Ref', value: ref },
              { label: 'Time', value: timeIST },
            ],
            nextStep: isComplete
              ? 'Make sure recovery details and password are secured on your side.'
              : 'Open the Deal Room to follow Admin transfer instructions.',
            siteUrl,
          }),
          isSeller ? [sellerEmail] : []
        );
      };

      const sendToSeller = async () => {
        if (deal.seller_id === user.id) return;
        await sendMail(
          sellerEmail,
          isComplete
            ? `Deal Completed - Payout Cleared for UID ${uid} (${ref})`
            : `Escrow Step ${deal.escrow_step} Active - UID ${uid} (${ref})`,
          buildSimpleEmail({
            badge: isComplete ? 'DEAL COMPLETED' : `ESCROW STEP ${deal.escrow_step}`,
            headline: isComplete
              ? 'Your deal is completed'
              : `Payment verified - Step ${deal.escrow_step} of 2 is active`,
            purpose: isComplete
              ? `${senderLabel} completed this deal. Your payout of Rs.${toMoney(deal.seller_payout)} is cleared for release.`
              : `${senderLabel} verified payment and unlocked Step ${deal.escrow_step} of 2.`,
            highlight: !isBuyer && !isSeller,
            rows: [
              { label: 'Updated By', value: senderLabel },
              { label: 'Listing', value: listingTitle },
              { label: 'FF UID', value: uid },
              { label: 'Your Net Payout', value: `Rs.${toMoney(deal.seller_payout)}` },
              { label: 'Deal Ref', value: ref },
              { label: 'Time', value: timeIST },
            ],
            nextStep: isComplete
              ? 'Thank you for trading safely on FF Escrow Vault.'
              : 'Open the Deal Room and follow Admin binding transfer instructions.',
            siteUrl,
          }),
          isBuyer ? [buyerEmail] : []
        );
      };

      if (isBuyer) {
        await sendToSeller();
      } else if (isSeller) {
        await sendToBuyer();
      } else {
        await Promise.all([sendToBuyer(), sendToSeller()]);
      }
      return NextResponse.json({ ok: true });
    }

    if (event === 'new_message') {
      const isProofNotice = /^payment proof uploaded/i.test(text);
      const isAdminSender = !isBuyer && !isSeller && isAdmin;
      const senderLabel = isBuyer
        ? `${buyerName} (buyer)`
        : isSeller
          ? `${sellerName} (seller)`
          : 'ADMIN';

      const targets: string[] = [];
      const extraExclude: string[] = [];

      if (isBuyer) {
        if (deal.seller_id !== user.id) targets.push(sellerEmail);
        extraExclude.push(buyerEmail);
      } else if (isSeller) {
        if (deal.buyer_id !== user.id) targets.push(buyerEmail);
        extraExclude.push(sellerEmail);
      } else {
        if (deal.buyer_id !== user.id) targets.push(buyerEmail);
        if (deal.seller_id !== user.id) targets.push(sellerEmail);
      }

      if (targets.length > 0) {
        await sendMail(
          targets,
          isProofNotice
            ? `Payment Proof Uploaded - UID ${uid} (${ref})`
            : isAdminSender
              ? `ADMIN Message in Deal Room - UID ${uid} (${ref})`
              : `New Message from ${senderLabel} - UID ${uid} (${ref})`,
          buildSimpleEmail({
            badge: isProofNotice
              ? 'PAYMENT PROOF'
              : isAdminSender
                ? 'ADMIN MESSAGE'
                : 'NEW MESSAGE',
            headline: isProofNotice
              ? `${buyerName} uploaded payment proof`
              : `${senderLabel} sent you a message`,
            purpose: isProofNotice
              ? `Buyer ${buyerName} uploaded an Escrow payment screenshot. Admin will verify it before Step 2 begins.`
              : `${senderLabel} sent a message in your Deal Room chat.`,
            messageLabel: isProofNotice ? 'Update Details' : 'Message',
            messageText: text || 'Open the Deal Room to view this update.',
            highlight: isAdminSender,
            rows: [
              { label: 'From', value: senderLabel },
              { label: 'Listing', value: listingTitle },
              { label: 'FF UID', value: uid },
              { label: 'Deal Ref', value: ref },
              { label: 'Time', value: timeIST },
            ],
            nextStep: isProofNotice
              ? 'Wait for Admin to confirm the payment before sharing login credentials.'
              : 'Open the Deal Room to read and reply.',
            siteUrl,
          }),
          extraExclude
        );
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Notify API error:', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}