import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { createClient } from '@/lib/supabase/server';

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'FF Escrow <onboarding@resend.dev>';

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function wrapEmail(title: string, bodyHtml: string, siteUrl: string) {
  return `
    <div style="background:#0c0c0e;color:#f4f4f5;font-family:Arial,sans-serif;padding:24px;border-radius:12px;max-width:560px;margin:auto;border:1px solid #27272a;">
      <div style="font-size:12px;letter-spacing:1.5px;color:#facc15;font-weight:bold;text-transform:uppercase;">FF ESCROW MARKETPLACE</div>
      <h2 style="margin:10px 0 14px;color:#ffffff;font-size:20px;">${escapeHtml(title)}</h2>
      <div style="color:#d4d4d8;font-size:14px;line-height:1.6;">${bodyHtml}</div>
      <div style="margin-top:22px;">
        <a href="${escapeHtml(/^https?:\/\//i.test(siteUrl) ? siteUrl : '#')}" style="background:#facc15;color:#09090b;text-decoration:none;padding:11px 20px;border-radius:8px;font-weight:bold;font-size:14px;display:inline-block;">
          Open Marketplace & Deal Room
        </a>
      </div>
      <p style="margin-top:24px;font-size:11px;color:#71717a;">Protected by 2-Step Platform Escrow. Never share credentials outside the official Deal Room.</p>
    </div>
  `;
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

    const payload = await request.json();
    const { event, listingId, dealId, text, reason } = payload;
    const siteUrl = new URL(request.url).origin;
    const adminEmail = process.env.ADMIN_EMAIL || '';

    if (!resend) {
      return NextResponse.json({ ok: true, skipped: 'RESEND_API_KEY not configured' });
    }

    const sendMail = async (to: string | string[], subject: string, html: string) => {
      const recipients = (Array.isArray(to) ? to : [to]).filter(Boolean);
      if (recipients.length === 0) return;
      try {
        await resend.emails.send({
          from: FROM_EMAIL,
          to: recipients,
          subject,
          html,
        });
      } catch (err) {
        console.error('Resend delivery notice:', err);
      }
    };

    if (event === 'listing_submitted' && listingId) {
      const { data: listing } = await supabase
        .from('listings')
        .select('*, seller:profiles(id, username, avatar_url, role, created_at)')
        .eq('id', listingId)
        .single();

      if (listing && adminEmail) {
        await sendMail(
          adminEmail,
          `[Admin Approval] New FF ID Submitted - UID ${listing.ff_uid} (Rs.${listing.price.toLocaleString('en-IN')})`,
          wrapEmail(
            'New Listing Awaiting Your Approval',
            `<p>Seller <strong>${escapeHtml(listing.seller?.username || 'User')}</strong> submitted a new Free Fire account:</p>
             <ul>
               <li><strong>Title:</strong> ${escapeHtml(listing.title)}</li>
               <li><strong>FF UID:</strong> ${escapeHtml(listing.ff_uid)}</li>
               <li><strong>Asking Price:</strong> Rs.${listing.price.toLocaleString('en-IN')}</li>
             </ul>
             <p>Open your Admin Panel to approve or reject this listing.</p>`,
            siteUrl
          )
        );
      }
    }

    if ((event === 'listing_approved' || event === 'listing_rejected') && listingId) {
      const { data: listing } = await supabase
        .from('listings')
        .select('*, seller:profiles(id, username, avatar_url, role, created_at)')
        .eq('id', listingId)
        .single();

      if (listing?.seller?.email) {
        const isApproved = event === 'listing_approved';
        await sendMail(
          listing.seller.email,
          isApproved
            ? `Your FF ID (UID ${listing.ff_uid}) is Now LIVE!`
            : `Update on Your FF ID Submission (UID ${listing.ff_uid})`,
          wrapEmail(
            isApproved ? 'Listing Approved & Published' : 'Listing Rejected by Admin',
            isApproved
              ? `<p>Great news! Your account <strong>${escapeHtml(listing.title)}</strong> (UID: ${escapeHtml(listing.ff_uid)}) is now live on the marketplace at <strong>Rs.${listing.price.toLocaleString('en-IN')}</strong>.</p>`
              : `<p>Your listing <strong>${escapeHtml(listing.title)}</strong> was not approved.</p>
                 <p><strong>Reason:</strong> ${escapeHtml(reason || 'Incomplete vault details or invalid UID.')}</p>`,
            siteUrl
          )
        );
      }
    }

    if (dealId) {
      const { data: deal } = await supabase
        .from('deals')
        .select('*, listing:listings(*), buyer:profiles!deals_buyer_id_fkey(id, username, avatar_url, role, created_at), seller:profiles!deals_seller_id_fkey(id, username, avatar_url, role, created_at)')
        .eq('id', dealId)
        .single();

      if (deal) {
        const buyerEmail = deal.buyer?.email;
        const sellerEmail = deal.seller?.email;
        const uid = deal.listing?.ff_uid || 'Account';

        if (event === 'offer_created' && sellerEmail) {
          await sendMail(
            sellerEmail,
            `New Offer Rs.${deal.offer_amount.toLocaleString('en-IN')} on UID ${uid}`,
            wrapEmail(
              'You Received a New Offer!',
              `<p>Buyer <strong>${escapeHtml(deal.buyer?.username)}</strong> placed an offer on <strong>${escapeHtml(deal.listing?.title)}</strong>:</p>
               <ul>
                 <li><strong>Offer Amount:</strong> Rs.${deal.offer_amount.toLocaleString('en-IN')}</li>
                 <li><strong>Admin Commission:</strong> -Rs.${(deal.offer_amount - deal.seller_payout).toLocaleString('en-IN')}</li>
                 <li><strong>Your Net Payout:</strong> <span style="color:#22c55e;font-weight:bold;">Rs.${deal.seller_payout.toLocaleString('en-IN')}</span></li>
               </ul>
               <p>Open My Deals to Accept, Counter, or Chat in the Deal Room.</p>`,
              siteUrl
            )
          );
        }

        if (event === 'offer_countered') {
          const targetEmail = user.id === deal.seller_id ? buyerEmail : sellerEmail;
          if (targetEmail) {
            await sendMail(
              targetEmail,
              `Counter Offer Rs.${deal.offer_amount.toLocaleString('en-IN')} - UID ${uid}`,
              wrapEmail(
                'New Counter Offer in Deal Room',
                `<p>The offer for <strong>${escapeHtml(deal.listing?.title)}</strong> has been updated to <strong>Rs.${deal.offer_amount.toLocaleString('en-IN')}</strong>.</p>
                 <p>Buyer Total: <strong>Rs.${deal.buyer_total.toLocaleString('en-IN')}</strong> | Seller Payout: <strong>Rs.${deal.seller_payout.toLocaleString('en-IN')}</strong></p>`,
                siteUrl
              )
            );
          }
        }

        if (event === 'offer_accepted') {
          await sendMail(
            [buyerEmail, sellerEmail, adminEmail],
            `Offer ACCEPTED (Rs.${deal.offer_amount.toLocaleString('en-IN')}) - Step 1 Escrow Started`,
            wrapEmail(
              'Offer Accepted! Escrow Step 1 Active',
              `<p>The deal for <strong>${escapeHtml(deal.listing?.title)}</strong> (UID: ${escapeHtml(uid)}) is locked at <strong>Rs.${deal.offer_amount.toLocaleString('en-IN')}</strong>.</p>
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
              isComplete ? 'Escrow Completed & Finalized' : `Moved to Escrow Step ${deal.escrow_step} of 2`,
              isComplete
                ? `<p>The transfer for <strong>${escapeHtml(deal.listing?.title)}</strong> is complete. Seller payout of <strong>Rs.${deal.seller_payout.toLocaleString('en-IN')}</strong> is cleared for release.</p>`
                : `<p>Your deal for <strong>${escapeHtml(deal.listing?.title)}</strong> has advanced to <strong>Step ${deal.escrow_step} of 2</strong>. Open the Deal Room to view the next instructions.</p>`,
              siteUrl
            )
          );
        }

        if (event === 'new_message') {
          const targetEmail = user.id === deal.seller_id ? buyerEmail : sellerEmail;
          if (targetEmail) {
            await sendMail(
              targetEmail,
              `New Deal Room Message - UID ${uid}`,
              wrapEmail(
                'New Message in Your Deal Room',
                `<p>You have a new message regarding <strong>${escapeHtml(deal.listing?.title)}</strong>:</p>
                 <blockquote style="border-left:3px solid #facc15;padding-left:12px;color:#ffffff;">${escapeHtml((text || '').slice(0, 200))}</blockquote>`,
                siteUrl
              )
            );
          }
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Notify API error:', error);
    return NextResponse.json({ ok: true });
  }
}
