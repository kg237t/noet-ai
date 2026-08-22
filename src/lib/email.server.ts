// Server-only Resend helper — calls the Resend API directly.
// Requires RESEND_API_KEY. Set EMAIL_FROM to a verified sender on your domain.
const RESEND_URL = "https://api.resend.com/emails";

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
}) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    console.warn("RESEND_API_KEY not set, skipping email");
    return { ok: false, error: "Email not configured" };
  }

  const from = process.env.EMAIL_FROM || "Noetrix <onboarding@resend.dev>";

  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from,
        to: [opts.to],
        subject: opts.subject,
        html: opts.html,
      }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.error("Email send failed", res.status, t);
      return { ok: false, error: `Email failed: ${res.status}` };
    }
    return { ok: true };
  } catch (e) {
    console.error("Email send error", e);
    return { ok: false, error: "Email error" };
  }
}
