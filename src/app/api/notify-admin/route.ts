import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import nodemailer from "nodemailer";
import { createClient } from "@supabase/supabase-js";

type WebhookPayload = {
  type?: string;
  table?: string;
  schema?: string;
  record?: Record<string, unknown> | null;
  old_record?: Record<string, unknown> | null;
};

type RowData = Record<string, unknown>;

function cleanStr(val: unknown): string {
  return typeof val === "string" ? val.trim() : "";
}

function isValidEmail(val: unknown): val is string {
  if (typeof val !== "string") return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

function pickFirstEmail(obj: RowData | null | undefined, keys: string[]): string {
  if (!obj) return "";
  for (const k of keys) {
    if (isValidEmail(obj[k])) return String(obj[k]).trim();
  }
  for (const [k, v] of Object.entries(obj)) {
    if (k.toLowerCase().includes("email") && isValidEmail(v)) {
      return String(v).trim();
    }
  }
  return "";
}

function pickFirstText(obj: RowData | null | undefined, keys: string[]): string {
  if (!obj) return "";
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number") return String(v);
  }
  return "";
}

function shortId(id: string): string {
  if (!id) return "";
  return `#${id.slice(0, 6).toUpperCase()}`;
}

function nameFromEmail(email: string): string {
  if (!email) return "";
  return email.split("@")[0].replace(/[._-]+/g, " ");
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "\u0026amp;")
    .replace(/</g, "\u0026lt;")
    .replace(/>/g, "\u0026gt;")
    .replace(/"/g, "\u0026quot;");
}

function buildCleanEmail(params: {
  badge: string;
  headline: string;
  purpose: string;
  messageLabel?: string;
  messageBox?: string;
  highlightMessage?: boolean;
  summaryRows: Array<{ label: string; value: string }>;
  footerNote?: string;
}): string {
  const rowsHtml = params.summaryRows
    .filter((r) => cleanStr(r.value))
    .map(
      (r) => `
      <tr>
        <td style="padding:7px 0;color:#cbb26a;font-size:12px;font-weight:600;width:34%;vertical-align:top;">${escapeHtml(r.label)}</td>
        <td style="padding:7px 0;color:#f5f0e1;font-size:13px;word-break:break-word;">${escapeHtml(r.value)}</td>
      </tr>`
    )
    .join("");

  const msgStyle = params.highlightMessage
    ? "padding:13px 15px;background:#f5c518;border:2px solid #fff3b0;border-radius:8px;font-size:15px;font-weight:700;color:#0b0b0d;line-height:1.5;white-space:pre-line;"
    : "padding:12px 14px;background:#1b180e;border:1px solid rgba(212,175,55,0.45);border-radius:8px;font-size:14px;color:#ffffff;line-height:1.5;white-space:pre-line;";

  return `
  <div style="background:#0b0b0d;padding:20px 12px;font-family:Arial,Helvetica,sans-serif;color:#f5f0e1;">
    <div style="max-width:500px;margin:0 auto;background:#131210;border:1px solid #d4af37;border-radius:12px;overflow:hidden;">
      <div style="padding:18px 20px;border-bottom:1px solid #2a2415;">
        <div style="display:inline-block;background:${params.highlightMessage ? "#f5c518" : "#d4af37"};color:#0b0b0d;font-size:10px;font-weight:700;padding:4px 10px;border-radius:999px;letter-spacing:0.6px;text-transform:uppercase;">${escapeHtml(params.badge)}</div>
        <h2 style="margin:12px 0 6px;font-size:18px;color:#f7df8b;line-height:1.35;">${escapeHtml(params.headline)}</h2>
        <p style="margin:0;font-size:13px;color:#d4d4d8;line-height:1.5;"><strong style="color:#f5f0e1;">Purpose:</strong> ${escapeHtml(params.purpose)}</p>
      </div>
      <div style="padding:16px 20px;">
        ${
          params.messageBox
            ? `<div style="margin-bottom:16px;">
                 <div style="font-size:11px;font-weight:700;color:#cbb26a;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:6px;">${escapeHtml(params.messageLabel || "Message")}</div>
                 <div style="${msgStyle}">${escapeHtml(params.messageBox)}</div>
               </div>`
            : ""
        }
        <table style="width:100%;border-collapse:collapse;">
          ${rowsHtml}
        </table>
        ${
          params.footerNote
            ? `<div style="margin-top:14px;padding-top:12px;border-top:1px solid #262216;font-size:12px;color:#b8b098;">${escapeHtml(params.footerNote)}</div>`
            : ""
        }
        <div style="margin-top:16px;text-align:center;">
          <a href="https://ff-escrow-vault.vercel.app" style="display:inline-block;background:#d4af37;color:#0b0b0d;text-decoration:none;font-size:12px;font-weight:700;padding:10px 18px;border-radius:8px;">OPEN ADMIN PANEL</a>
        </div>
      </div>
    </div>
  </div>`;
}

function formatInr(val: unknown): string {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return "";
  return `Rs.${Math.round(num).toLocaleString("en-IN")}`;
}

async function resolveUsers(record: RowData, table: string) {
  let buyerEmail = pickFirstEmail(record, ["buyer_email", "customer_email"]);
  let sellerEmail = pickFirstEmail(record, ["seller_email", "owner_email", "vendor_email"]);
  let senderEmail = pickFirstEmail(record, ["sender_email", "from_email", "email"]);

  let buyerName = pickFirstText(record, ["buyer_name", "buyer_username"]);
  let sellerName = pickFirstText(record, ["seller_name", "seller_username"]);
  let senderName = pickFirstText(record, ["sender_name", "sender_username", "username"]);

  let buyerId = pickFirstText(record, ["buyer_id", "customer_id"]);
  let sellerId = pickFirstText(record, ["seller_id", "owner_id", "vendor_id"]);
  const senderId = pickFirstText(record, ["sender_id", "user_id"]);

  const dealId =
    table === "deals"
      ? pickFirstText(record, ["id", "deal_id", "escrow_id", "order_id"])
      : pickFirstText(record, ["deal_id", "escrow_id", "order_id"]);
  let listingId =
    table === "listings"
      ? pickFirstText(record, ["id", "listing_id", "item_id", "post_id"])
      : pickFirstText(record, ["listing_id", "item_id", "post_id"]);

  let listingTitle = pickFirstText(record, ["title"]);
  let ffUid = pickFirstText(record, ["ff_uid"]);
  let amountVal: unknown = record.offer_amount ?? record.price;

  const supabaseUrl = cleanStr(
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  );
  const serviceKey = cleanStr(
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  if (supabaseUrl && serviceKey) {
    try {
      const supabase = createClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      if (dealId) {
        const { data: deal } = await supabase
          .from("deals")
          .select("*")
          .eq("id", dealId)
          .maybeSingle();

        if (deal) {
          buyerEmail = buyerEmail || pickFirstEmail(deal, ["buyer_email", "customer_email"]);
          sellerEmail = sellerEmail || pickFirstEmail(deal, ["seller_email", "owner_email"]);
          buyerName = buyerName || pickFirstText(deal, ["buyer_name", "buyer_username"]);
          sellerName = sellerName || pickFirstText(deal, ["seller_name", "seller_username"]);
          buyerId = buyerId || pickFirstText(deal, ["buyer_id", "customer_id"]);
          sellerId = sellerId || pickFirstText(deal, ["seller_id", "owner_id", "vendor_id"]);
          listingId = listingId || pickFirstText(deal, ["listing_id"]);
          if (!amountVal && deal.offer_amount) amountVal = deal.offer_amount;
        }
      }

      if (listingId) {
        const { data: listing } = await supabase
          .from("listings")
          .select("*")
          .eq("id", listingId)
          .maybeSingle();

        if (listing) {
          sellerEmail =
            sellerEmail || pickFirstEmail(listing, ["seller_email", "owner_email", "email"]);
          sellerName = sellerName || pickFirstText(listing, ["seller_name", "username"]);
          sellerId = sellerId || pickFirstText(listing, ["seller_id", "owner_id", "user_id"]);
          listingTitle = listingTitle || pickFirstText(listing, ["title"]);
          ffUid = ffUid || pickFirstText(listing, ["ff_uid"]);
          if (!amountVal && listing.price) amountVal = listing.price;
        }
      }

      const ids = Array.from(new Set([buyerId, sellerId, senderId].filter(Boolean)));
      const applyProfile = (pId: string, pEmail: string, pName: string) => {
        if (pId === buyerId) {
          buyerEmail = buyerEmail || pEmail;
          buyerName = buyerName || pName;
        }
        if (pId === sellerId) {
          sellerEmail = sellerEmail || pEmail;
          sellerName = sellerName || pName;
        }
        if (pId === senderId) {
          senderEmail = senderEmail || pEmail;
          senderName = senderName || pName;
        }
      };

      if (ids.length > 0) {
        for (const tbl of ["profiles", "private_user_details"]) {
          const { data: rows } = await supabase.from(tbl).select("*").in("id", ids);
          if (Array.isArray(rows)) {
            for (const p of rows) {
              applyProfile(
                String(p.id || ""),
                pickFirstEmail(p, ["email", "user_email", "contact_email"]),
                pickFirstText(p, ["username", "full_name", "name", "display_name"])
              );
            }
          }
        }

        for (const uid of ids) {
          try {
            const { data } = await supabase.auth.admin.getUserById(uid);
            const u = data?.user;
            if (u) {
              const meta = (u.user_metadata || {}) as RowData;
              const authEmail = cleanStr(u.email);
              const authName =
                pickFirstText(meta, ["username", "full_name", "name", "display_name"]) ||
                nameFromEmail(authEmail);
              applyProfile(uid, authEmail, authName);
            }
          } catch {
            // ignore if key doesn't have admin scope
          }
        }
      }
    } catch {
      // Fallback cleanly
    }
  }

  buyerName = buyerName || nameFromEmail(buyerEmail) || "buyer";
  sellerName = sellerName || nameFromEmail(sellerEmail) || "seller";
  senderName = senderName || nameFromEmail(senderEmail) || "";

  return {
    buyerEmail,
    sellerEmail,
    senderEmail,
    buyerName,
    sellerName,
    senderName,
    dealId,
    listingTitle,
    ffUid,
    amountText: formatInr(amountVal),
  };
}

export async function POST(req: NextRequest) {
  try {
    const expectedSecret = cleanStr(process.env.NOTIFY_WEBHOOK_SECRET);
    const providedSecret = cleanStr(req.headers.get("x-webhook-secret"));

    const isValidSecret =
      expectedSecret.length > 0 &&
      providedSecret.length > 0 &&
      Buffer.byteLength(providedSecret, "utf8") === Buffer.byteLength(expectedSecret, "utf8") &&
      timingSafeEqual(Buffer.from(providedSecret, "utf8"), Buffer.from(expectedSecret, "utf8"));
    if (!isValidSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: WebhookPayload;
    try {
      body = (await req.json()) as WebhookPayload;
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const op = cleanStr(body.type).toUpperCase() || "EVENT";
    const table = cleanStr(body.table).toLowerCase() || "activity";
    const record: RowData =
      body.record && typeof body.record === "object" ? body.record : {};
    const rawOld = (body as unknown as Record<string, unknown>).old_record;
    const oldRecord: RowData | null =
      rawOld && typeof rawOld === "object" ? (rawOld as RowData) : null;

    // Skip noisy message metadata updates (e.g. migrations/edits)
    if (table === "messages" && op === "UPDATE") {
      return NextResponse.json({ ok: true, skipped: "message update ignored" });
    }

    const smtpUser = cleanStr(process.env.SMTP_USER);
    const smtpPass = cleanStr(process.env.SMTP_PASS).replace(/\s+/g, "");
    const adminEmail =
      cleanStr(process.env.ADMIN_NOTIFY_EMAIL) || "yashmishrabolte@gmail.com";

    if (!smtpUser || !smtpPass) {
      return NextResponse.json({ error: "Missing SMTP credentials" }, { status: 500 });
    }

    const {
      buyerEmail,
      sellerEmail,
      senderEmail,
      buyerName,
      sellerName,
      senderName,
      dealId,
      listingTitle,
      ffUid,
      amountText,
    } = await resolveUsers(record, table);

    const adminEmailLower = adminEmail.toLowerCase();
    const role = (pickFirstText(record, ["sender_role", "role"]) || "user").toLowerCase();
    const isAdminSender =
      role === "admin" ||
      (senderEmail && senderEmail.toLowerCase() === adminEmailLower) ||
      (senderEmail && senderEmail.toLowerCase() === smtpUser.toLowerCase());

    const offerMeta: RowData | null =
      record.offer_meta && typeof record.offer_meta === "object"
        ? (record.offer_meta as RowData)
        : null;
    const metaKind = pickFirstText(offerMeta || {}, ["kind"]).toLowerCase();

    const statusVal = pickFirstText(record, ["status", "approval_status", "payment_status"]).toLowerCase();
    const oldStatusVal = oldRecord
      ? pickFirstText(oldRecord, ["status", "approval_status", "payment_status"]).toLowerCase()
      : "";

    // Never echo Admin's own actions back to Admin
    if (table === "messages" && (isAdminSender || metaKind === "payment_verified")) {
      return NextResponse.json({ ok: true, skipped: "admin own message" });
    }

    if (table === "listings" && op === "INSERT" && sellerEmail.toLowerCase() === adminEmailLower) {
      return NextResponse.json({ ok: true, skipped: "admin own listing" });
    }

    if (table === "listings" && op === "UPDATE") {
      if (statusVal === oldStatusVal || statusVal === "approved" || statusVal === "rejected") {
        return NextResponse.json({ ok: true, skipped: "admin listing decision/minor edit" });
      }
    }

    if (table === "deals" && op === "INSERT" && buyerEmail.toLowerCase() === adminEmailLower) {
      return NextResponse.json({ ok: true, skipped: "admin own test offer" });
    }

    if (table === "deals" && op === "UPDATE" && oldRecord) {
      const stepChanged = String(oldRecord.escrow_step ?? "") !== String(record.escrow_step ?? "");
      const offerChanged = String(oldRecord.offer_amount ?? "") !== String(record.offer_amount ?? "");
      const statusChanged = statusVal !== oldStatusVal;
      if (!stepChanged && !offerChanged && !statusChanged) {
        return NextResponse.json({ ok: true, skipped: "no meaningful deal change" });
      }
      // Step 1 -> 2 payment verification is triggered by Admin
      if (String(oldRecord.escrow_step ?? "") === "1" && String(record.escrow_step ?? "") === "2" && statusVal === "accepted") {
        return NextResponse.json({ ok: true, skipped: "admin step verification" });
      }
    }

    const rawSender =
      senderName ||
      (role === "buyer" ? buyerName : role === "seller" ? sellerName : "user");
    const senderTag = isAdminSender ? "ADMIN" : `${rawSender} (${role})`;

    const messageText = pickFirstText(record, [
      "content",
      "message",
      "text",
      "body",
      "note",
      "description",
      "reason",
      "issue",
      "details",
    ]);

    const timeIST = new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

    const ref = shortId(dealId);
    let badge = "ADMIN ALERT";
    let subject = `FF Escrow Alert (${ref || table})`;
    let headline = "New activity on FF Escrow Vault";
    let purpose = `A new ${table} update requires your attention.`;
    let messageLabel = "Message";
    let displayMessage = messageText;
    let footerNote: string | undefined;

    if (table === "messages" && metaKind === "payment_proof") {
      const utr = pickFirstText(offerMeta || {}, ["utr"]);
      const paidAmt = formatInr(offerMeta?.amount) || amountText;
      badge = "PAYMENT PROOF";
      subject = `Payment Proof Uploaded - Deal ${ref || "Check Admin"}`;
      headline = `${buyerName} uploaded a payment proof`;
      purpose = "Buyer submitted an Escrow UPI screenshot. Verify the payment and unlock Step 2.";
      messageLabel = "Submission Note";
      displayMessage = utr ? `${messageText}\nUTR: ${utr}` : messageText;
      footerNote = paidAmt ? `Expected deposit: ${paidAmt}` : undefined;
    } else if (table === "messages") {
      badge = "NEW MESSAGE";
      subject = `New message from ${senderTag}${ref ? ` (${ref})` : ""}`;
      headline = `${senderTag} sent a Deal Room message`;
      purpose = "A participant sent a message inside an active Deal Room.";
      messageLabel = "Chat Message";
    } else if (table === "deals" && op === "INSERT") {
      badge = "NEW OFFER";
      subject = `New Offer ${amountText || ""} - ${ref || "Deal"}`.trim();
      headline = `${buyerName} placed an offer`;
      purpose = `A buyer made a new offer on ${listingTitle || "a listing"}.`;
      displayMessage = "";
    } else if (table === "deals" && statusVal === "completed") {
      badge = "DEAL COMPLETED";
      subject = `Deal ${ref} Completed`;
      headline = `Deal ${ref} is completed`;
      purpose = "Escrow transfer finished. Confirm seller payout release if pending.";
      displayMessage = "";
    } else if (table === "deals" && statusVal === "accepted") {
      badge = "OFFER ACCEPTED";
      subject = `Offer Accepted - Deal ${ref} (${amountText || ""})`.trim();
      headline = `Offer accepted - Step 1 Escrow active`;
      purpose = "Buyer and seller locked this deal price. Wait for buyer payment proof.";
      displayMessage = "";
    } else if (table === "deals") {
      badge = "DEAL UPDATE";
      subject = `Deal Updated - ${ref || "Deal"} (${statusVal || "update"})`;
      headline = `Counter offer or deal status updated`;
      purpose = "The offer price or status changed inside this deal.";
      displayMessage = "";
    } else if (table === "listings") {
      badge = "APPROVAL NEEDED";
      subject = `New Listing Submitted - UID ${ffUid || "Check Admin"}`;
      headline = `${sellerName} submitted a new listing`;
      purpose = "A new Free Fire ID listing is waiting for your approval.";
      displayMessage = "";
    } else if (table === "customer_complaints") {
      badge = "COMPLAINT";
      subject = `New Complaint from ${senderName || "User"}`;
      headline = "New customer complaint received";
      purpose = "A user raised a complaint that needs your review.";
      messageLabel = "Complaint Details";
    } else if (table === "deal_proofs") {
      badge = "DEAL PROOF";
      subject = `New Deal Proof Added`;
      headline = "New verified deal proof entry";
      purpose = "A deal proof record was added or updated.";
    }

    const summaryRows = [
      {
        label: "From",
        value: table === "listings" ? `${sellerName} (seller)` : table === "deals" && op === "INSERT" ? `${buyerName} (buyer)` : senderTag,
      },
      { label: "Listing", value: listingTitle },
      { label: "FF UID", value: ffUid },
      { label: "Amount", value: amountText },
      { label: "Buyer", value: table === "listings" || table === "customer_complaints" ? "" : `${buyerName} (buyer)` },
      { label: "Seller", value: table === "customer_complaints" ? "" : `${sellerName} (seller)` },
      { label: "Status", value: statusVal },
      { label: "Deal Ref", value: ref },
      { label: "Time", value: `${timeIST} IST` },
    ];

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: smtpUser, pass: smtpPass },
    });

    // Strictly Admin-only monitoring alert (buyer/seller notifications are handled by /api/notify
    // using the authenticated caller ID so senders never get their own email back)
    await transporter.sendMail({
      from: `"FF Escrow Vault" <${smtpUser}>`,
      to: adminEmail,
      subject: subject.replace(/[\r\n]+/g, " ").trim().slice(0, 180),
      html: buildCleanEmail({
        badge,
        headline,
        purpose,
        messageLabel,
        messageBox: displayMessage,
        highlightMessage: table === "customer_complaints" || metaKind === "payment_proof",
        summaryRows,
        footerNote,
      }),
    });

    return NextResponse.json({ ok: true, sentTo: [adminEmail] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to send notification";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}