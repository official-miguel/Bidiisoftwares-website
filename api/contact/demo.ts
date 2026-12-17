import type { VercelRequest, VercelResponse } from "@vercel/node";
import nodemailer from "nodemailer";
import { headerSafe, resendConfigured, sendEmail } from "../_lib/mail";
import { requesterConfirmation, teamNotification, type DemoRequest } from "../_lib/demo-emails";

/**
 * POST /api/contact/demo
 *
 * The website's "Book my demo" form. Sends two emails through Resend from
 * Bidii's own domain:
 *   1. to the team (CONTACT_EMAIL), with Reply going straight to the school
 *   2. to the school, confirming we received the request
 *
 * Falls back to the older SMTP setup (SMTP_HOST/USER/PASS) for the team email
 * when RESEND_API_KEY is not set, so the form keeps working either way.
 *
 * Spam protection: a hidden "website" field people never see (bots fill it
 * in), a minimum time on the form, and length limits on every field. Caught
 * bots get the normal success response so they learn nothing.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIMITS = { school: 120, name: 100, email: 254, note: 2000 };
/** A person needs at least this long to fill in four fields. */
const MIN_FILL_MS = 2500;

type Validated = { data: DemoRequest } | { error: string } | { spam: true };

function validate(body: unknown): Validated {
  if (!body || typeof body !== "object") {
    return { error: "Request body must be a JSON object." };
  }
  const b = body as Record<string, unknown>;

  // Honeypot: hidden from people, irresistible to form-filling bots.
  if (typeof b["website"] === "string" && b["website"].trim() !== "") return { spam: true };
  // Submitted faster than a person could type.
  const startedAt = Number(b["startedAt"]);
  if (Number.isFinite(startedAt) && startedAt > 0 && Date.now() - startedAt < MIN_FILL_MS) return { spam: true };

  const str = (key: string) => (typeof b[key] === "string" ? (b[key] as string).trim() : "");
  const school = str("school");
  const name = str("name");
  const email = str("email");
  const note = str("note");

  if (!school) return { error: "School name is required." };
  if (!name) return { error: "Contact name is required." };
  if (!EMAIL_RE.test(email)) return { error: "A valid work email address is required." };
  if (school.length > LIMITS.school) return { error: "Please shorten the school name." };
  if (name.length > LIMITS.name) return { error: "Please shorten your name." };
  if (email.length > LIMITS.email) return { error: "Please check your email address." };
  if (note.length > LIMITS.note) return { error: `Please keep your note under ${LIMITS.note} characters.` };

  return { data: { school, name, email, note: note || undefined } };
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  return `${(local ?? "").slice(0, 2)}****@${domain ?? ""}`;
}

// ---------------------------------------------------------------------------
// Fallback: the original SMTP delivery (team email only)
// ---------------------------------------------------------------------------
async function sendViaSmtp(to: string, email: { subject: string; html: string; text: string }, req: DemoRequest) {
  const host = process.env["SMTP_HOST"];
  const port = Number(process.env["SMTP_PORT"] ?? 587);
  const user = process.env["SMTP_USER"];
  const pass = process.env["SMTP_PASS"];
  if (!host || !user || !pass) {
    throw new Error("No email configured: set RESEND_API_KEY (or SMTP_HOST, SMTP_USER and SMTP_PASS).");
  }
  const transporter = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
  await transporter.sendMail({
    from: `"Bidii Website" <${user}>`,
    to,
    replyTo: `"${headerSafe(req.name)}" <${req.email}>`,
    subject: email.subject,
    text: email.text,
    // The branded HTML uses an inline logo that only the Resend path attaches.
    html: email.html.replace(/<img src="cid:[^"]*"[^>]*>/, ""),
  });
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }

  const result = validate(req.body);
  if ("spam" in result) {
    console.warn("[demo] dropped a likely bot submission");
    return res.status(200).json({ success: true });
  }
  if ("error" in result) {
    return res.status(400).json({ success: false, message: result.error });
  }

  const request = result.data;
  const teamEmail = process.env["CONTACT_EMAIL"]?.trim() || "bidiisoftwares.1.ke@gmail.com";
  const team = teamNotification(request, new Date());

  // Without Resend, fall back to the original SMTP team email only.
  if (!resendConfigured()) {
    try {
      await sendViaSmtp(teamEmail, team, request);
    } catch (err) {
      console.error("[demo] team email (SMTP) failed:", err);
      return res.status(500).json({ success: false, message: "Failed to send your request. Please try again later." });
    }
    return res.status(200).json({ success: true });
  }

  // 1. The team must get the request: if this fails, tell the visitor.
  const sent = await sendEmail({
    fromName: "Bidii Schools Website",
    to: teamEmail,
    replyTo: `${headerSafe(request.name)} <${request.email}>`,
    subject: team.subject,
    html: team.html,
    text: team.text,
    tag: "demo_request_team",
  });
  if (!sent.ok) {
    console.error(`[demo] team email failed: ${sent.error}`);
    return res.status(500).json({ success: false, message: "Failed to send your request. Please try again later." });
  }

  // 2. Confirmation to the school: best effort, the request is already safe.
  const confirmation = requesterConfirmation(request, teamEmail);
  const confirmed = await sendEmail({
    fromName: "Bidii Schools",
    to: request.email,
    replyTo: teamEmail,
    subject: confirmation.subject,
    html: confirmation.html,
    text: confirmation.text,
    tag: "demo_request_confirmation",
  });
  if (!confirmed.ok) {
    console.error(`[demo] confirmation to ${maskEmail(request.email)} failed: ${confirmed.error}`);
  }

  return res.status(200).json({ success: true });
}
