import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendEmail } from "./email.server";
import { createHash } from "crypto";
import { NCERT_LIBRARY } from "@/data/ncert";

const ADMIN_EMAIL = "kartikgautam626@gmail.com";
const ADMIN_PASSWORD_SHA256 = "02aaa570f5bf43000546b967b19d91e34d940e1786cb7151c7971c8298e92fe2";

function hashPassword(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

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

export const bootstrapAdminAccount = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ email: z.string().email(), password: z.string().min(8).max(128) }).parse(input),
  )
  .handler(async ({ data }) => {
    const email = data.email.trim().toLowerCase();
    if (email !== ADMIN_EMAIL || hashPassword(data.password) !== ADMIN_PASSWORD_SHA256) {
      return { ok: false as const, error: "Invalid admin credentials." };
    }

    const { data: users, error: listError } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listError) return { ok: false as const, error: "Could not prepare admin login." };

    const existing = users.users.find((u) => u.email?.toLowerCase() === ADMIN_EMAIL);
    const authResult = existing
      ? await supabaseAdmin.auth.admin.updateUserById(existing.id, {
          password: data.password,
          email_confirm: true,
          user_metadata: { full_name: "Admin" },
        })
      : await supabaseAdmin.auth.admin.createUser({
          email: ADMIN_EMAIL,
          password: data.password,
          email_confirm: true,
          user_metadata: { full_name: "Admin" },
        });

    if (authResult.error || !authResult.data.user) {
      console.error("admin bootstrap failed", authResult.error);
      return { ok: false as const, error: "Could not create the admin session." };
    }

    const userId = authResult.data.user.id;
    await supabaseAdmin.from("profiles").upsert(
      {
        user_id: userId,
        full_name: "Admin",
        email: ADMIN_EMAIL,
        plan: "unlimited",
        notes_used_this_month: 0,
        papers_used_this_month: 0,
      },
      { onConflict: "user_id" },
    );
    await supabaseAdmin.from("user_roles").upsert(
      [
        { user_id: userId, role: "user" },
        { user_id: userId, role: "admin" },
      ],
      { onConflict: "user_id,role" },
    );

    return { ok: true as const };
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
    if (req.status !== "pending") return { ok: false as const, error: "Already processed" };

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
    const appUrl = (process.env.APP_URL || "http://localhost:8080").replace(/\/$/, "");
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
          <p>Activate in one click: <a href="${appUrl}/activate?code=${encodeURIComponent(code)}">${appUrl}/activate</a></p>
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

// ===== NCERT bulk pre-cache =====
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function sha(s: string) {
  return createHash("sha256").update(s).digest("hex");
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK) as unknown as number[]);
  }
  return btoa(binary);
}

function allChapterUrls(classFilter?: string): string[] {
  const urls: string[] = [];
  for (const cls of NCERT_LIBRARY) {
    if (classFilter && cls.classLevel !== classFilter) continue;
    for (const s of cls.streams) {
      for (const sub of s.subjects) {
        for (const ch of sub.chapters) urls.push(ch.url);
      }
    }
  }
  return urls;
}

export const adminNcertCacheStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const all = allChapterUrls();
    const hashes = all.map((u) => sha(u));
    const { data } = await supabaseAdmin
      .from("ncert_pdf_cache")
      .select("url_hash")
      .in("url_hash", hashes);
    const cached = new Set((data ?? []).map((r) => r.url_hash));
    const perClass: Record<string, { total: number; cached: number }> = {};
    for (const cls of NCERT_LIBRARY) {
      const urls = allChapterUrls(cls.classLevel);
      perClass[cls.classLevel] = {
        total: urls.length,
        cached: urls.filter((u) => cached.has(sha(u))).length,
      };
    }
    return { total: all.length, cached: cached.size, perClass };
  });

export const adminNcertPrecacheBatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        classLevel: z.enum(["9", "10", "11", "12"]).optional(),
        limit: z.number().int().min(1).max(15).default(8),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const all = allChapterUrls(data.classLevel);
    const hashes = all.map((u) => sha(u));
    const { data: existing } = await supabaseAdmin
      .from("ncert_pdf_cache")
      .select("url_hash")
      .in("url_hash", hashes);
    const done = new Set((existing ?? []).map((r) => r.url_hash));
    const todo = all.filter((u) => !done.has(sha(u))).slice(0, data.limit);

    let ok = 0;
    let failed = 0;
    const failures: { url: string; reason: string }[] = [];

    for (const url of todo) {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 25_000);
        const res = await fetch(url, {
          signal: ctrl.signal,
          headers: {
            "User-Agent": UA,
            Accept: "application/pdf,*/*;q=0.8",
            Referer: "https://ncert.nic.in/textbook.php",
          },
          redirect: "follow",
        });
        clearTimeout(t);
        if (!res.ok) {
          failed++;
          failures.push({ url, reason: `HTTP ${res.status}` });
          continue;
        }
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const base64 = bytesToBase64(bytes);
        await supabaseAdmin.from("ncert_pdf_cache").upsert(
          {
            url_hash: sha(url),
            url,
            pdf_base64: base64,
            size_bytes: bytes.length,
          },
          { onConflict: "url_hash" },
        );
        ok++;
      } catch (e: unknown) {
        failed++;
        failures.push({ url, reason: e instanceof Error ? e.message : "fetch failed" });
      }
    }

    const remaining = all.length - done.size - ok;
    return { ok, failed, remaining, totalForScope: all.length, alreadyCached: done.size, failures };
  });

export const adminNcertPrecacheUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ url: z.string().url() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const url = data.url;
    const urlHash = sha(url);

    const { data: existing } = await supabaseAdmin
      .from("ncert_pdf_cache")
      .select("url_hash,size_bytes")
      .eq("url_hash", urlHash)
      .maybeSingle();
    if (existing) {
      return { ok: true as const, cached: true, size: existing.size_bytes };
    }

    const attempts = [0, 1000, 3000, 6000];
    let lastErr = "Unknown error";
    for (let i = 0; i < attempts.length; i++) {
      if (attempts[i]) await new Promise((r) => setTimeout(r, attempts[i]));
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 25_000);
        const res = await fetch(url, {
          signal: ctrl.signal,
          headers: {
            "User-Agent": UA,
            Accept: "application/pdf,*/*;q=0.8",
            Referer: "https://ncert.nic.in/textbook.php",
          },
          redirect: "follow",
        });
        clearTimeout(t);
        if (!res.ok) {
          lastErr = `HTTP ${res.status}`;
          if (res.status < 500 && res.status !== 429) break;
          continue;
        }
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const header = new TextDecoder().decode(bytes.slice(0, 8));
        if (!header.includes("%PDF")) {
          lastErr = "Not a PDF";
          continue;
        }
        const base64 = bytesToBase64(bytes);
        await supabaseAdmin.from("ncert_pdf_cache").upsert(
          { url_hash: urlHash, url, pdf_base64: base64, size_bytes: bytes.length },
          { onConflict: "url_hash" },
        );
        return { ok: true as const, cached: false, size: bytes.length };
      } catch (e) {
        lastErr = e instanceof Error ? e.message : "fetch failed";
      }
    }
    return { ok: false as const, error: lastErr };
  });
