import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendEmail } from "./email.server";

async function assertAdmin(userId: string) {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (!data) throw new Error("Forbidden");
}

function generateCode() {
  // 12-char readable code: NOE-XXXX-XXXX
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `NOE-${s.slice(0, 4)}-${s.slice(4)}`;
}

export const amIAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    return { isAdmin: !!data };
  });

export const adminListUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return { users: data ?? [] };
  });

export const adminListPaymentRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { data, error } = await supabaseAdmin
      .from("payment_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);

    // sign screenshot URLs
    const items = await Promise.all(
      (data ?? []).map(async (r) => {
        let screenshot_url: string | null = null;
        if (r.screenshot_path) {
          const { data: signed } = await supabaseAdmin.storage
            .from("payment-screenshots")
            .createSignedUrl(r.screenshot_path, 60 * 60);
          screenshot_url = signed?.signedUrl ?? null;
        }
        return { ...r, screenshot_url };
      }),
    );
    return { requests: items };
  });

export const adminApprovePayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        request_id: z.string().uuid(),
        plan: z.enum(["premium", "unlimited"]).default("premium"),
        duration_days: z.number().int().min(1).max(3650).default(30),
        notes: z.string().max(500).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);

    const { data: req, error: reqErr } = await supabaseAdmin
      .from("payment_requests")
      .select("*")
      .eq("id", data.request_id)
      .single();
    if (reqErr || !req) return { ok: false as const, error: "Request not found" };
    if (req.status !== "pending")
      return { ok: false as const, error: "Already processed" };

    // Generate code
    const code = generateCode();
    const { data: codeRow, error: codeErr } = await supabaseAdmin
      .from("activation_codes")
      .insert({
        code,
        plan: data.plan,
        duration_days: data.duration_days,
        created_by: context.userId,
        notes: `Payment ${req.id} — ${req.full_name} (${req.email})`,
      })
      .select()
      .single();
    if (codeErr || !codeRow) {
      console.error(codeErr);
      return { ok: false as const, error: "Could not create activation code" };
    }

    await supabaseAdmin
      .from("payment_requests")
      .update({
        status: "approved",
        reviewer_id: context.userId,
        reviewed_at: new Date().toISOString(),
        activation_code_id: codeRow.id,
        admin_notes: data.notes ?? null,
      })
      .eq("id", req.id);

    // Email user with code
    await sendEmail({
      to: req.email,
      subject: "Your Noetrix Premium activation code",
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a">
          <h1 style="font-size:22px;margin:0 0 12px">Welcome to Noetrix Premium 🎉</h1>
          <p>Hi ${escapeHtml(req.full_name)},</p>
          <p>Your payment has been verified. Use the code below to activate your ${data.plan} plan for ${data.duration_days} days:</p>
          <div style="margin:20px 0;padding:18px;background:#f1f5f9;border-radius:12px;text-align:center;font-size:24px;font-weight:700;letter-spacing:2px;color:#0f172a;">
            ${code}
          </div>
          <p>Activate in one click: <a href="https://noetrix.lovable.app/activate?code=${encodeURIComponent(code)}">noetrix.lovable.app/activate</a></p>
          <p style="color:#64748b;font-size:13px;margin-top:24px">If you didn't request this, please ignore this email.</p>
        </div>
      `,
    });

    return { ok: true as const, code };
  });

export const adminRejectPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        request_id: z.string().uuid(),
        notes: z.string().max(500).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { error } = await supabaseAdmin
      .from("payment_requests")
      .update({
        status: "rejected",
        reviewer_id: context.userId,
        reviewed_at: new Date().toISOString(),
        admin_notes: data.notes ?? null,
      })
      .eq("id", data.request_id);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const adminListCodes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const { data, error } = await supabaseAdmin
      .from("activation_codes")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    return { codes: data ?? [] };
  });

export const adminCreateCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        plan: z.enum(["premium", "unlimited"]).default("premium"),
        duration_days: z.number().int().min(1).max(3650).default(30),
        notes: z.string().max(500).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const code = generateCode();
    const { data: row, error } = await supabaseAdmin
      .from("activation_codes")
      .insert({
        code,
        plan: data.plan,
        duration_days: data.duration_days,
        notes: data.notes ?? null,
        created_by: context.userId,
      })
      .select()
      .single();
    if (error || !row) return { ok: false as const, error: error?.message ?? "Insert failed" };
    return { ok: true as const, code: row };
  });

export const adminRevokeCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const { error } = await supabaseAdmin
      .from("activation_codes")
      .update({ status: "revoked" })
      .eq("id", data.id);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
