import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import crypto from 'crypto';

const AMP = String.fromCharCode(38);

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, AMP + 'amp;')
    .replace(/</g, AMP + 'lt;')
    .replace(/>/g, AMP + 'gt;')
    .replace(/"/g, AMP + 'quot;')
    .replace(/'/g, AMP + '#39;');
}

function isSensitiveKey(key: string): boolean {
  return /password|secret|token|otp|api_?key|hash/i.test(key);
}

function formatVal(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val.length > 1000 ? val.slice(0, 1000) + '...' : val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    const str = JSON.stringify(val);
    return str.length > 1000 ? str.slice(0, 1000) + '...' : str;
  } catch {
    return '[object]';
  }
}

function pickFirst(rec: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    if (Object.prototype.hasOwnProperty.call(rec, k) && !isSensitiveKey(k)) {
      const v = formatVal(rec[k]).trim();
      if (v) return v;
    }
  }
  return '';
}

function prettyLabel(key: string): string {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function getBadgeLabel(table: string, eventType: string): string {
  const t = table.toLowerCase();
  if (/msg|message|chat/.test(t)) return eventType === 'INSERT' ? 'NEW CHAT MESSAGE' : 'CHAT UPDATED';
  if (/offer|bid/.test(t)) return eventType === 'INSERT' ? 'NEW OFFER' : 'OFFER UPDATED';
  if (/deal|order|purchase|transaction|escrow/.test(t)) {
    return eventType === 'INSERT' ? 'NEW PURCHASE / DEAL' : 'DEAL UPDATED';
  }
  if (/listing|account|item|post/.test(t)) {
    return eventType === 'INSERT' ? 'NEW LISTING' : 'LISTING UPDATED';
  }
  return eventType + ' | ' + table.toUpperCase();
}

export async function POST(req: Request) {
  const webhookSecret = process.env.NOTIFY_WEBHOOK_SECRET || '';
  const smtpUser = process.env.SMTP_USER || '';
  const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const adminEmail = process.env.ADMIN_NOTIFY_EMAIL || '';

  if (!webhookSecret || !smtpUser || !smtpPass || !adminEmail) {
    return NextResponse.json(
      { error: 'Missing env vars: NOTIFY_WEBHOOK_SECRET, SMTP_USER, SMTP_PASS, ADMIN_NOTIFY_EMAIL' },
      { status: 500 }
    );
  }

  const providedSecret = req.headers.get('x-webhook-secret') || '';
  const expectedBuf = Buffer.from(webhookSecret, 'utf8');
  const providedBuf = Buffer.from(providedSecret, 'utf8');
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!isRecord(body)) {
    return NextResponse.json({ error: 'Payload must be a JSON object' }, { status: 400 });
  }

  const eventType = typeof body.type === 'string' ? body.type.toUpperCase() : 'INSERT';
  const table = typeof body.table === 'string' ? body.table : 'activity';
  const record = isRecord(body.record) ? body.record : {};
  const oldRecord = isRecord(body.old_record) ? body.old_record : null;

  const changedKeys: string[] = [];
  if (eventType === 'UPDATE' && oldRecord) {
    const allKeys = new Set([...Object.keys(record), ...Object.keys(oldRecord)]);
    for (const key of allKeys) {
      if (key === 'updated_at' || isSensitiveKey(key)) continue;
      if (formatVal(record[key]) !== formatVal(oldRecord[key])) {
        changedKeys.push(key);
      }
    }
    if (changedKeys.length === 0) {
      return NextResponse.json({ ok: true, skipped: 'no meaningful changes' });
    }
  }

  const badge = getBadgeLabel(table, eventType);
  const role = pickFirst(record, ['sender_role', 'role', 'user_role', 'from_role', 'author_role']);
  const sender = pickFirst(record, ['sender_email', 'sender_name', 'from_email', 'user_email', 'email', 'sender_id', 'user_id']);
  const buyer = pickFirst(record, ['buyer_email', 'buyer_name', 'buyer_id']);
  const seller = pickFirst(record, ['seller_email', 'seller_name', 'seller_id']);
  const amount = pickFirst(record, ['offer_amount', 'amount', 'price', 'offer_price', 'total_amount', 'final_price']);
  const status = pickFirst(record, ['status', 'state', 'deal_status']);
  const itemTitle = pickFirst(record, ['listing_title', 'account_title', 'title', 'name', 'subject']);
  const dealRef = pickFirst(record, ['deal_id', 'order_id', 'listing_id', 'room_id', 'id']);
  const messageText = pickFirst(record, ['message', 'content', 'text', 'body', 'note', 'comment', 'reason']);

  const subjectParts = ['[' + badge + ']'];
  if (itemTitle) subjectParts.push(itemTitle.slice(0, 45));
  if (amount) {
    const cleanAmt = amount.replace(/[^0-9.,]/g, '');
    subjectParts.push(cleanAmt ? 'Rs ' + cleanAmt : amount);
  }
  if (role) subjectParts.push('by ' + role.toUpperCase());
  else if (sender) subjectParts.push(sender.slice(0, 35));
  else if (dealRef) subjectParts.push('#' + dealRef.slice(0, 12));
  const subject = subjectParts.join(' - ');

  const highlights: Array<[string, string]> = [];
  if (role) highlights.push(['Role', role.toUpperCase()]);
  if (sender) highlights.push(['From', sender]);
  if (buyer) highlights.push(['Buyer', buyer]);
  if (seller) highlights.push(['Seller', seller]);
  if (itemTitle) highlights.push(['Listing / Item', itemTitle]);
  if (amount) highlights.push(['Amount', amount]);
  if (status) highlights.push(['Status', status]);
  if (dealRef) highlights.push(['Ref ID', dealRef]);

  const highlightRowsHtml = highlights
    .map(
      ([label, val]) =>
        '<tr>' +
        '<td style="padding:7px 10px;color:#a1a1aa;font-size:12px;border-bottom:1px solid #27272a;width:130px;">' +
        escapeHtml(label) +
        '</td>' +
        '<td style="padding:7px 10px;color:#f4f4f5;font-size:12px;font-weight:600;border-bottom:1px solid #27272a;word-break:break-word;">' +
        escapeHtml(val) +
        '</td></tr>'
    )
    .join('');

  const detailEntries = Object.entries(record)
    .filter(([, val]) => formatVal(val).trim() !== '')
    .map(([key, val]) => {
      const safeVal = isSensitiveKey(key) ? '[REDACTED]' : formatVal(val);
      const isChanged = changedKeys.includes(key);
      const oldText =
        isChanged && oldRecord && !isSensitiveKey(key)
          ? ' <span style="color:#71717a;">(was: ' + escapeHtml(formatVal(oldRecord[key]) || 'empty') + ')</span>'
          : '';
      return (
        '<tr>' +
        '<td style="padding:6px 8px;color:' + (isChanged ? '#fbbf24' : '#8c8c94') + ';font-size:11px;border-bottom:1px solid #202024;width:135px;vertical-align:top;">' +
        escapeHtml(prettyLabel(key)) + (isChanged ? ' *' : '') +
        '</td>' +
        '<td style="padding:6px 8px;color:#d4d4d8;font-size:11px;border-bottom:1px solid #202024;word-break:break-word;">' +
        escapeHtml(safeVal) + oldText +
        '</td></tr>'
      );
    })
    .join('');

  const messageBlockHtml = messageText
    ? '<div style="margin:16px 0;background-color:#09090b;border:1px solid #59441a;border-left:3px solid #fbbf24;border-radius:8px;padding:12px 14px;">' +
      '<div style="font-size:10px;letter-spacing:1.5px;color:#d4a33b;text-transform:uppercase;margin-bottom:6px;">Message / Note</div>' +
      '<div style="font-size:13px;color:#ffffff;line-height:1.5;white-space:pre-wrap;word-break:break-word;">' +
      escapeHtml(messageText) +
      '</div></div>'
    : '';

  const timeIst = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const html =
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#09090b;padding:18px 10px;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;">' +
    '<tr><td align="center">' +
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:540px;background-color:#111113;border:1px solid #3d3118;border-radius:14px;overflow:hidden;">' +
    '<tr><td style="height:3px;background-color:#f59e0b;font-size:0;line-height:0;">' + AMP + 'nbsp;</td></tr>' +
    '<tr><td style="padding:20px 22px;">' +
    '<div style="font-size:10px;font-weight:700;letter-spacing:2px;color:#fbbf24;text-transform:uppercase;">' + escapeHtml(badge) + '</div>' +
    '<div style="font-size:16px;font-weight:700;color:#ffffff;margin-top:6px;">YashMishra Escrow Admin Alert</div>' +
    '<div style="font-size:11px;color:#8c8c94;margin-top:4px;">Table: ' + escapeHtml(table) + ' | ' + escapeHtml(timeIst) + ' IST</div>' +
    messageBlockHtml +
    (highlightRowsHtml
      ? '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-top:14px;background-color:#161619;border:1px solid #27272a;border-radius:8px;border-collapse:collapse;">' +
        highlightRowsHtml +
        '</table>'
      : '') +
    '<div style="font-size:10px;letter-spacing:1.5px;color:#71717a;text-transform:uppercase;margin:18px 0 6px;">Full Record Details' + (changedKeys.length ? ' (* changed)' : '') + '</div>' +
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#0c0c0e;border:1px solid #202024;border-radius:8px;border-collapse:collapse;">' +
    (detailEntries || '<tr><td style="padding:8px;color:#71717a;font-size:11px;">No fields returned.</td></tr>') +
    '</table>' +
    '<div style="text-align:center;margin-top:18px;">' +
    '<a href="https://ff-escrow-vault.vercel.app" style="display:inline-block;padding:10px 22px;background-color:#1f1a0f;border:1px solid #f59e0b;border-radius:8px;color:#fbbf24;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;">Open Marketplace ' + AMP + 'rarr;</a>' +
    '</div></td></tr></table></td></tr></table>';

  const textLines = [
    badge + ' - YashMishra Escrow Alert (' + timeIst + ' IST)',
    'Table: ' + table,
    '',
    ...(messageText ? ['Message: ' + messageText, ''] : []),
    ...highlights.map(([k, v]) => k + ': ' + v),
    '',
    'Open: https://ff-escrow-vault.vercel.app',
  ];

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: smtpUser, pass: smtpPass },
  });

  try {
    await transporter.sendMail({
      from: '"YashMishra Escrow Alerts" <' + smtpUser + '>',
      to: adminEmail,
      subject,
      text: textLines.join('\n'),
      html,
    });
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'SMTP send failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
