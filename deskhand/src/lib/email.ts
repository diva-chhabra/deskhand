// Sends email through Resend (resend.com) when RESEND_API_KEY is set.
// Without a key (local development), emails are printed to the server log instead,
// and the most recent link is returned to the caller so you can still click through.

import { config } from "./config";

export type Email = { to: string; subject: string; text: string };

export async function sendEmail(email: Email): Promise<void> {
  if (!config.resendApiKey) {
    console.log(`\n[email] To: ${email.to}\n[email] Subject: ${email.subject}\n${email.text}\n`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: config.emailFrom, to: [email.to], subject: email.subject, text: email.text }),
    });
    if (!res.ok) console.error("[email] Resend error", res.status, await res.text());
  } catch (e) {
    // Never fail the user's action because an email couldn't be sent.
    console.error("[email] send failed", e);
  }
}

const sign = "\n\nThe Deskhand team";

export const emails = {
  verify: (name: string, link: string): Omit<Email, "to"> => ({
    subject: "Confirm your Deskhand email",
    text: `Hi ${name},\n\nConfirm your email to start using Deskhand:\n${link}\n\nThe link works for 24 hours. If you didn't sign up, ignore this email.${sign}`,
  }),
  reset: (name: string, link: string): Omit<Email, "to"> => ({
    subject: "Reset your Deskhand password",
    text: `Hi ${name},\n\nSet a new password here:\n${link}\n\nThe link works for 1 hour. If you didn't ask for this, you can ignore this email; your password hasn't changed.${sign}`,
  }),
  taskUpdate: (name: string, line: string, taskTitle: string, link: string): Omit<Email, "to"> => ({
    subject: `${line} · ${taskTitle}`,
    text: `Hi ${name},\n\n${line}: "${taskTitle}".\n\nOpen the task: ${link}${sign}`,
  }),
  devApproved: (name: string, link: string): Omit<Email, "to"> => ({
    subject: "You're approved on Deskhand",
    text: `Hi ${name},\n\nYour professional profile is approved. Clients can now see you and hire you for tasks.\n\nYour profile: ${link}${sign}`,
  }),
};
