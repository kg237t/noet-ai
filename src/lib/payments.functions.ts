import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const redeemActivationCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ code: z.string().trim().min(4).max(40) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: res, error } = await supabase.rpc("redeem_activation_code", {
      _code: data.code,
    });
    if (error) {
      console.error("redeem error", error);
      return { ok: false as const, error: "Could not redeem code. Please try again." };
    }
    const r = res as { ok: boolean; error?: string; plan?: string; expires_at?: string };
    if (!r.ok) return { ok: false as const, error: r.error ?? "Invalid code" };
    return { ok: true as const, plan: r.plan!, expires_at: r.expires_at! };
  });

const PaymentInput = z.object({
  full_name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  mobile: z
    .string()
    .trim()
    .regex(/^[+0-9 -]{7,20}$/, "Enter a valid mobile number"),
  upi_txn_id: z.string().trim().min(4).max(60),
  amount_inr: z.number().int().min(1).max(100_000).default(199),
  screenshot_base64: z.string().min(100).max(8_000_000).optional(), // base64 data url body
  screenshot_mime: z.string().regex(/^image\/(png|jpe?g|webp)$/).optional(),
});

export const submitPaymentRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PaymentInput.parse(input))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    let screenshotPath: string | null = null;

    if (data.screenshot_base64 && data.screenshot_mime) {
      const ext = data.screenshot_mime.split("/")[1].replace("jpeg", "jpg");
      const filename = `${userId}/${Date.now()}.${ext}`;
      const buf = Buffer.from(data.screenshot_base64, "base64");
      const { error: upErr } = await supabaseAdmin.storage
        .from("payment-screenshots")
        .upload(filename, buf, { contentType: data.screenshot_mime, upsert: false });
      if (upErr) {
        console.error("screenshot upload failed", upErr);
        return { ok: false as const, error: "Could not upload screenshot. Try a smaller image." };
      }
      screenshotPath = filename;
    }

    const { error } = await supabaseAdmin.from("payment_requests").insert({
      user_id: userId,
      full_name: data.full_name,
      email: data.email,
      mobile: data.mobile,
      upi_txn_id: data.upi_txn_id,
      amount_inr: data.amount_inr,
      screenshot_path: screenshotPath,
    });
    if (error) {
      console.error("payment insert failed", error);
      return { ok: false as const, error: "Could not submit request. Please try again." };
    }
    return { ok: true as const };
  });

export const listMyPaymentRequests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("payment_requests")
      .select("id, status, amount_inr, created_at, reviewed_at, admin_notes")
      .order("created_at", { ascending: false });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, requests: data ?? [] };
  });
