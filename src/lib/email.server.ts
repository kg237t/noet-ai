// Server-only Resend helper.
// Sends through the Lovable connector gateway when LOVABLE_API_KEY is present,
// otherwise falls back to direct Resend if RESEND_API_KEY is configured.
const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
const DIRECT_URL = "https://api.resend.com/emails";

const FROM = "Noetrix <onboarding@resend.dev>";

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
}) {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    console.warn("RESEND_API_KEY not set, skipping email");
    return { ok: false, error: "Email not configured" };
  }

  const body = JSON.stringify({
    from: FROM,
    to: [opts.to],
    subject: opts.subject,
    html: opts.html,
  });

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    let url = DIRECT_URL;
    if (lovableKey) {
      url = `${GATEWAY_URL}/emails`;
      headers["Authorization"] = `Bearer ${lovableKey}`;
      headers["X-Connection-Api-Key"] = resendKey;
    } else {
      headers["Authorization"] = `Bearer ${resendKey}`;
    }
    const res = await fetch(url, { method: "POST", headers, body });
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
