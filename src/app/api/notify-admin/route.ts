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
  messageBox?: string;
  highlightMessage?: boolean;
  summaryRows: Array<{ label: string; value: string }>;
  footerNote?: string;
}): string {
  const rowsHtml = params.summaryRows
    .filter((r) => r.value)
    .map(
      (r) => `
      <tr>
        <td style="padding:8px 0;color:#cbb26a;font-size:12px;font-weight:600;width:32%;vertical-align:top;">${escapeHtml(r.label)}</td>
        <td style="padding:8px 0;color:#f5f0e1;font-size:13px;word-break:break-word;">${escapeHtml(r.value)}</td>
      </tr>`
    )
    .join("");

  const msgStyle = params.highlightMessage
    ? "margin-bottom:16px;padding:14px 16px;background:#f5c518;border:2px solid #fff3b0;border-radius:8px;font-size:15px;font-weight:700;color:#0b0b0d;line-height:1.45;"
    : "margin-bottom:16px;padding:12px 14px;background:#1b180e;border:1px solid rgba(212,175,55,0.45);border-radius:8px;font-size:14px;color:#ffffff;line-height:1.45;";

  return `
  <div style="background:#0b0b0d;padding:20px 12px;font-family:Arial,Helvetica,sans-serif;color:#f5f0e1;">
    <div style="max-width:480px;margin:0 auto;background:#131210;border:1px solid #d4af37;border-radius:12px;overflow:hidden;">
      <div style="padding:18px 20px;border-bottom:1px solid #2a2415;">
        <div style="display:inline-block;background:${params.highlightMessage ? "#f5c518" : "#d4af37"};color:#0b0b0d;font-size:10px;font-weight:700;padding:4px 10px;border-radius:999px;letter-spacing:0.6px;text-transform:uppercase;">${escapeHtml(params.badge)}</div>
        <h2 style="margin:12px 0 0;font-size:18px;color:#f7df8b;line-height:1.35;">${escapeHtml(params.headline)}</h2>
      </div>
      <div style="padding:16px 20px;">
        ${
          params.messageBox
            ? `<div style="${msgStyle}">${escapeHtml(params.messageBox)}</div>`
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
          <a href="https://ff-escrow-vault.vercel.app" style="display:inline-block;background:#d4af37;color:#0b0b0d;text-decoration:none;font-size:12px;font-weight:700;padding:10px 18px;border-radius:8px;">OPEN MARKETPLACE -></a>
        </div>
      </div>
    </div>
  </div>`;
}

async function resolveUsers(record: RowData) {
  let buyerEmail = pickFirstEmail(record, ["buyer_email", "customer_email"]);
  let sellerEmail = pickFirstEmail(record, ["seller_email", "owner_email", "vendor_email"]);
  let senderEmail = pickFirstEmail(record, ["sender_email", "from_email", "email"]);

  let buyerName = pickFirstText(record, ["buyer_name", "buyer_username"]);
  let sellerName = pickFirstText(record, ["seller_name", "seller_username"]);
  let senderName = pickFirstText(record, ["sender_name", "sender_username", "username"]);

  let buyerId = pickFirstText(record, ["buyer_id", "customer_id"]);
  let sellerId = pickFirstText(record, ["seller_id", "owner_id", "vendor_id"]);
  const senderId = pickFirstText(record, ["sender_id", "user_id"]);
  const dealId = pickFirstText(record, ["deal_id", "escrow_id", "order_id"]);
  const listingId = pickFirstText(record, ["listing_id", "item_id", "post_id"]);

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
        }
      }

      if (listingId && (!sellerEmail || !sellerName)) {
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

        // Fallback to Supabase Auth admin lookup for username & email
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

  return { buyerEmail, sellerEmail, senderEmail, buyerName, sellerName, senderName, dealId };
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

    const smtpUser = cleanStr(process.env.SMTP_USER);
    const smtpPass = cleanStr(process.env.SMTP_PASS).replace(/\s+/g, "");
    const adminEmail =
      cleanStr(process.env.ADMIN_NOTIFY_EMAIL) || "yashmishrabolte@gmail.com";

    if (!smtpUser || !smtpPass) {
      return NextResponse.json({ error: "Missing SMTP credentials" }, { status: 500 });
    }

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: smtpUser, pass: smtpPass },
    });

    const {
      buyerEmail,
      sellerEmail,
      senderEmail,
      buyerName,
      sellerName,
      senderName,
      dealId,
    } = await resolveUsers(record);

    const role = (pickFirstText(record, ["sender_role", "role"]) || "user").toLowerCase();
    const isAdminSender =
      role === "admin" ||
      senderEmail.toLowerCase() === adminEmail.toLowerCase() ||
      senderEmail.toLowerCase() === smtpUser.toLowerCase();

    const rawSender =
      senderName ||
      (role === "buyer" ? buyerName : role === "seller" ? sellerName : "user");

    const senderTag = isAdminSender ? "ADMIN" : `${rawSender}(${role})`;

    const messageText = pickFirstText(record, ["content", "message", "text", "body", "note"]);
    const statusVal = pickFirstText(record, [
      "status",
      "approval_status",
      "payment_status",
    ]);
    const timeIST = new Date().toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

    const isChat = table === "messages";
    const isPayment = table === "deal_proofs" || /pay|verif|paid/i.test(statusVal);
    const isCompleted = /complet|done/i.test(statusVal);
    const isApproval = table === "listings" || /approv|pending/i.test(statusVal);

    let badge = isAdminSender ? "ADMIN UPDATE" : "NEW UPDATE";
    let subject = `FF Escrow Alert (${shortId(dealId) || table})`;
    let headline = `Update in ${table} (${op})`;

    if (isChat) {
      badge = isAdminSender ? "ADMIN MESSAGE" : "NEW CHAT";
      subject = `${senderTag} sent a message`;
      headline = `${senderTag} sent a new message`;
    } else if (isCompleted) {
      badge = "DEAL COMPLETED";
      subject = `Deal ${shortId(dealId)} Completed`;
      headline = `Deal ${shortId(dealId)} has been completed`;
    } else if (isPayment) {
      badge = "PAYMENT PROOF";
      subject = `Payment update for Deal ${shortId(dealId)}`;
      headline = `Payment proof / verification update`;
    } else if (isApproval) {
      badge = "APPROVAL";
      subject = `Listing / Approval update`;
      headline = `New listing or approval update`;
    }

    const summaryRows = [
      {
        label: "From",
        value: `${senderTag}${senderEmail && !isAdminSender ? ` - ${senderEmail}` : ""}`,
      },
      { label: "Buyer", value: `${buyerName}(buyer)${buyerEmail ? ` - ${buyerEmail}` : ""}` },
      { label: "Seller", value: `${sellerName}(seller)${sellerEmail ? ` - ${sellerEmail}` : ""}` },
      { label: "Status", value: statusVal },
      { label: "Deal Ref", value: shortId(dealId) },
      { label: "Time", value: `${timeIST} IST` },
    ];

    const sentTo: string[] = [];

    await transporter.sendMail({
      from: `"FF Escrow Vault" <${smtpUser}>`,
      to: adminEmail,
      subject,
      html: buildCleanEmail({
        badge,
        headline,
        messageBox: messageText,
        highlightMessage: isAdminSender,
        summaryRows,
      }),
    });
    sentTo.push(adminEmail);

    if (buyerEmail && sellerEmail && buyerEmail.toLowerCase() !== sellerEmail.toLowerCase()) {
      await transporter.sendMail({
        from: `"FF Escrow Vault" <${smtpUser}>`,
        to: buyerEmail,
        subject: isAdminSender
          ? `ADMIN Message (${shortId(dealId) || "Deal"})`
          : `FF Escrow: ${sellerName}(seller) (${shortId(dealId) || "Deal"})`,
        html: buildCleanEmail({
          badge,
          headline: isAdminSender ? "New message from ADMIN" : `Update with ${sellerName}(seller)`,
          messageBox: messageText,
          highlightMessage: isAdminSender,
          summaryRows: [
            { label: "From", value: senderTag },
            { label: "Seller", value: `${sellerName}(seller)` },
            { label: "Deal Ref", value: shortId(dealId) },
            { label: "Time", value: `${timeIST} IST` },
          ],
          footerNote: "For your safety, please keep all payments and proofs inside FF Escrow Vault.",
        }),
      });
      sentTo.push(buyerEmail);

      await transporter.sendMail({
        from: `"FF Escrow Vault" <${smtpUser}>`,
        to: sellerEmail,
        subject: isAdminSender
          ? `ADMIN Message (${shortId(dealId) || "Deal"})`
          : `FF Escrow: ${buyerName}(buyer) (${shortId(dealId) || "Deal"})`,
        html: buildCleanEmail({
          badge,
          headline: isAdminSender ? "New message from ADMIN" : `Update with ${buyerName}(buyer)`,
          messageBox: messageText,
          highlightMessage: isAdminSender,
          summaryRows: [
            { label: "From", value: senderTag },
            { label: "Buyer", value: `${buyerName}(buyer)` },
            { label: "Deal Ref", value: shortId(dealId) },
            { label: "Time", value: `${timeIST} IST` },
          ],
          footerNote: "For your safety, please keep all payments and proofs inside FF Escrow Vault.",
        }),
      });
      sentTo.push(sellerEmail);
    }

    return NextResponse.json({ ok: true, sentTo });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to send notification";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}


