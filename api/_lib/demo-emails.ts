/**
 * The two emails sent when a school asks for a demo on the website:
 *   1. to the Bidii team: the request, with Reply going straight to the school
 *   2. to the school: a confirmation that we received it and what happens next
 */

import { BRAND, button, details, esc, layout, p, signOff, title } from "./mail";

export interface DemoRequest {
  school: string;
  name: string;
  email: string;
  note?: string;
}

/** "16 Dec 2026 at 9:42 PM EAT". The team and the schools are in Kenya. */
export function formatEat(date: Date = new Date()): string {
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Nairobi",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${day} at ${time} EAT`;
}

function firstName(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((w) => !/^(mr|mrs|ms|miss|dr|prof|mwalimu|madam|sir)\.?$/i.test(w));
  return parts[0] ?? "";
}

function noteHtml(note?: string): string {
  return note ? esc(note).replace(/\n/g, "<br>") : `<span style="color:${BRAND.colors.muted}">No note</span>`;
}

// ---------------------------------------------------------------------------
// 1. To the team
// ---------------------------------------------------------------------------

export function teamNotification(req: DemoRequest, receivedAt: Date) {
  const when = formatEat(receivedAt);
  const subject = `New demo request: ${req.school}`;
  const html = layout({
    preview: `${req.name} from ${req.school} would like a walkthrough. Reply to this email to answer them.`,
    reason: `You're receiving this because a demo request was submitted on ${BRAND.websiteUrl.replace("https://", "")}.`,
    body: [
      title("New demo request"),
      p(`<strong>${esc(req.school)}</strong> would like a walkthrough of ${esc(BRAND.name)}.`),
      details([
        ["School", esc(req.school)],
        ["Contact", esc(req.name)],
        ["Work email", `<a href="mailto:${esc(req.email)}" style="color:${BRAND.colors.primary}">${esc(req.email)}</a>`],
        ["Wants to understand", noteHtml(req.note)],
        ["Received", esc(when)],
      ]),
      p(`Press <strong>Reply</strong> to answer ${esc(firstName(req.name) || req.name)} directly. They've been sent a confirmation, so they know we have it.`),
      button(`mailto:${req.email}?subject=${encodeURIComponent(`Your Bidii Schools demo for ${req.school}`)}`, `Email ${firstName(req.name) || "them"}`),
    ].join(""),
  });
  const text = [
    `New demo request: ${req.school}`,
    "",
    `School: ${req.school}`,
    `Contact: ${req.name}`,
    `Work email: ${req.email}`,
    `Wants to understand: ${req.note || "No note"}`,
    `Received: ${when}`,
    "",
    "Reply to this email to answer them directly.",
  ].join("\n");
  return { subject, html, text };
}

// ---------------------------------------------------------------------------
// 2. To the school
// ---------------------------------------------------------------------------

export function requesterConfirmation(req: DemoRequest, teamEmail: string) {
  const subject = `We've received your ${BRAND.name} demo request`;
  const name = firstName(req.name);
  const html = layout({
    preview: `Thanks for your interest in ${BRAND.name}. We'll be in touch shortly to arrange a walkthrough for ${req.school}.`,
    reason: `You're receiving this because you asked for a demo on ${BRAND.websiteUrl.replace("https://", "")}.`,
    body: [
      title("Thanks, we've got your request"),
      p(name ? `Hi ${esc(name)},` : "Hi,"),
      p(
        `Thank you for your interest in ${esc(BRAND.name)}. We'll be in touch shortly to arrange a walkthrough for ` +
          `<strong>${esc(req.school)}</strong>: a practical look at how Bidii would work for your school, not a hard sell.`
      ),
      p("Here's what you sent us:"),
      details([
        ["School", esc(req.school)],
        ["Your name", esc(req.name)],
        ["Work email", esc(req.email)],
        ["You'd like to understand", noteHtml(req.note)],
      ]),
      p(`Anything to add? Just reply to this email and it will reach our team at ${esc(teamEmail)}.`),
      button(BRAND.websiteUrl, `Explore ${BRAND.name}`),
      p(`If you didn't ask for a demo, you can ignore this email.`, true),
      signOff(),
    ].join(""),
  });
  const text = [
    name ? `Hi ${name},` : "Hi,",
    "",
    `Thank you for your interest in ${BRAND.name}. We'll be in touch shortly to arrange a walkthrough for ${req.school}.`,
    "",
    "Here's what you sent us:",
    `School: ${req.school}`,
    `Your name: ${req.name}`,
    `Work email: ${req.email}`,
    `You'd like to understand: ${req.note || "No note"}`,
    "",
    `Anything to add? Just reply to this email and it will reach our team at ${teamEmail}.`,
    "",
    "If you didn't ask for a demo, you can ignore this email.",
    "",
    "Thanks,",
    `The ${BRAND.name} team`,
  ].join("\n");
  return { subject, html, text };
}
