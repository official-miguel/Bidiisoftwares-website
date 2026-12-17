/**
 * Email for the bidiischools.co.ke website.
 *
 * Sends through Resend from Bidii's own domain (the same sender, layout and
 * branding as the Bidii app's emails), with the Bidii logo embedded so it
 * always shows. Files in api/_lib are helpers, not Vercel functions.
 *
 * Env:
 *   RESEND_API_KEY        required to send through Resend
 *   EMAIL_SENDING_DOMAIN  optional, default "mail.bidiischools.co.ke"
 */

import { Resend } from "resend";
import { BIDII_LOGO_PNG_BASE64 } from "./logo";

export const BRAND = {
  name: "Bidii Schools",
  company: "Trillionaire Designs",
  address: "Nairobi, Kenya",
  websiteUrl: "https://www.bidiischools.co.ke",
  logoContentId: "bidii-logo",
  colors: {
    primary: "#2c7f7e",
    ink: "#25343a",
    muted: "#68757b",
    line: "#e4ecee",
    page: "#f8fafb",
    soft: "#eef5f4",
  },
  font: "Inter, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
};

const c = BRAND.colors;

export function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ---------------------------------------------------------------------------
// Building blocks (table-based HTML with inline styles: works in every client)
// ---------------------------------------------------------------------------

export function title(text: string): string {
  return `<h1 style="margin:0 0 16px;font-size:22px;line-height:30px;font-weight:700;color:${c.ink}">${esc(text)}</h1>`;
}

/** A paragraph. `html` is trusted markup: escape any user text before passing it. */
export function p(html: string, muted = false): string {
  return `<p style="margin:12px 0;font-size:15px;line-height:24px;color:${muted ? c.muted : c.ink}">${html}</p>`;
}

export function details(rows: Array<[label: string, value: string]>): string {
  const cells = rows
    .map(([label, value], i) => {
      const border = i > 0 ? `border-top:1px solid ${c.line};` : "";
      return `<tr>
        <td style="${border}padding:8px 0;width:38%;vertical-align:top;font-size:14px;color:${c.muted}">${esc(label)}</td>
        <td style="${border}padding:8px 0;vertical-align:top;font-size:14px;font-weight:500;color:${c.ink};word-break:break-word">${value}</td>
      </tr>`;
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;border:1px solid ${c.line};border-radius:8px;border-collapse:separate">
    <tr><td style="padding:8px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${cells}</table></td></tr>
  </table>`;
}

export function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr>
    <td style="border-radius:8px;background:${c.primary}">
      <a href="${esc(href)}" style="display:inline-block;padding:12px 24px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px">${esc(label)}</a>
    </td>
  </tr></table>`;
}

export function signOff(): string {
  return p(`Thanks,<br>The ${BRAND.name} team`);
}

/** The full email: Bidii header, card with a teal top edge, company footer. */
export function layout(opts: { preview: string; reason: string; body: string }): string {
  const footer = `margin:8px 0 0;font-size:12px;line-height:18px;color:${c.muted}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<title>${esc(BRAND.name)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap">
</head>
<body style="margin:0;padding:32px 0;background:${c.page};font-family:${BRAND.font}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(opts.preview)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:0 16px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
    <tr><td style="padding-bottom:20px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="width:48px;vertical-align:middle">
          <img src="cid:${BRAND.logoContentId}" width="40" height="40" alt="" style="display:block;border-radius:10px;background:${c.soft}">
        </td>
        <td style="vertical-align:middle;font-size:24px;line-height:28px;font-weight:700;letter-spacing:-0.5px;color:${c.ink}">bidii</td>
      </tr></table>
    </td></tr>
    <tr><td style="background:#ffffff;border:1px solid ${c.line};border-top:4px solid ${c.primary};border-radius:12px;padding:32px">
      ${opts.body}
    </td></tr>
    <tr><td style="padding:24px 8px 0">
      <p style="${footer};margin-top:0">${esc(BRAND.name)} · from ${esc(BRAND.company)}<br>${esc(BRAND.address)}</p>
      <p style="${footer}">${esc(opts.reason)}</p>
      <p style="${footer}">
        <a href="${BRAND.websiteUrl}/#faq" style="color:${c.muted};text-decoration:underline">Help</a> ·
        <a href="${BRAND.websiteUrl}/?legal=privacy" style="color:${c.muted};text-decoration:underline">Privacy</a>
      </p>
    </td></tr>
  </table>
</td></tr></table>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------

export interface OutgoingEmail {
  /** Display name of the sender, e.g. "Bidii Schools". */
  fromName: string;
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  /** Short label for Resend's dashboard, e.g. "demo_request_team". */
  tag: string;
}

let client: Resend | null | undefined;
function getClient(): Resend | null {
  if (client !== undefined) return client;
  const key = process.env["RESEND_API_KEY"]?.trim();
  client = key ? new Resend(key) : null;
  return client;
}

export function resendConfigured(): boolean {
  return getClient() !== null;
}

/** Display names can't contain characters that would break an email header. */
export function headerSafe(value: string): string {
  return value.replace(/[\r\n"<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export async function sendEmail(email: OutgoingEmail): Promise<{ ok: true; id?: string } | { ok: false; error: string }> {
  const resend = getClient();
  if (!resend) return { ok: false, error: "RESEND_API_KEY is not set" };

  const domain = process.env["EMAIL_SENDING_DOMAIN"]?.trim() || "mail.bidiischools.co.ke";
  try {
    const { data, error } = await resend.emails.send({
      from: `${headerSafe(email.fromName)} <notification@${domain}>`,
      to: email.to,
      replyTo: email.replyTo,
      subject: email.subject,
      html: email.html,
      text: email.text,
      attachments: [
        {
          filename: "bidii-logo.png",
          content: BIDII_LOGO_PNG_BASE64,
          contentType: "image/png",
          contentId: BRAND.logoContentId,
        },
      ],
      tags: [
        { name: "app", value: "bidii_website" },
        { name: "template", value: email.tag },
      ],
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, id: data?.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
