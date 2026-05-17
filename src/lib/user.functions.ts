import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const FREE_NOTES_LIMIT = 5;
const FREE_PAPERS_LIMIT = 10;
const PREMIUM_NOTES_LIMIT = 30;
const PREMIUM_PAPERS_LIMIT = 50;

export type ProfileDTO = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  mobile: string | null;
  plan: "free" | "premium" | "unlimited";
  premium_expires_at: string | null;
  notes_used_this_month: number;
  papers_used_this_month: number;
  notes_limit: number;
  papers_limit: number;
};

function limitsFor(plan: string, unlimited: boolean) {
  if (unlimited || plan === "unlimited") {
    return { notes_limit: 999_999, papers_limit: 999_999 };
  }
  if (plan === "premium") {
    return { notes_limit: PREMIUM_NOTES_LIMIT, papers_limit: PREMIUM_PAPERS_LIMIT };
  }
  return { notes_limit: FREE_NOTES_LIMIT, papers_limit: FREE_PAPERS_LIMIT };
}

async function getOrCreateProfile(userId: string, email: string | null) {
  // try fetch
  let { data } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) {
    await supabaseAdmin.from("profiles").insert({
      user_id: userId,
      email,
      plan: email?.toLowerCase() === "kartikgautam626@gmail.com" ? "unlimited" : "free",
    });
    const { data: created } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    data = created;
  }

  // Reset monthly counters if past reset date
  if (data && new Date(data.usage_reset_at) <= new Date()) {
    const nextReset = new Date();
    nextReset.setMonth(nextReset.getMonth() + 1);
    nextReset.setDate(1);
    nextReset.setHours(0, 0, 0, 0);
    await supabaseAdmin
      .from("profiles")
      .update({
        notes_used_this_month: 0,
        papers_used_this_month: 0,
        usage_reset_at: nextReset.toISOString(),
      })
      .eq("user_id", userId);
    data = { ...data, notes_used_this_month: 0, papers_used_this_month: 0 };
  }

  // Expire premium if past expiry
  if (
    data &&
    data.plan === "premium" &&
    data.premium_expires_at &&
    new Date(data.premium_expires_at) < new Date()
  ) {
    await supabaseAdmin
      .from("profiles")
      .update({ plan: "free", premium_expires_at: null })
      .eq("user_id", userId);
    data = { ...data, plan: "free" };
  }

  return data!;
}

export const getMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ProfileDTO> => {
    const { userId, claims } = context;
    const email = (claims as any)?.email ?? null;
    const row = await getOrCreateProfile(userId, email);
    const isAdminEmail = (row.email ?? "").toLowerCase() === "kartikgautam626@gmail.com";
    const lim = limitsFor(row.plan, isAdminEmail);
    return {
      user_id: row.user_id,
      full_name: row.full_name,
      email: row.email,
      mobile: row.mobile,
      plan: row.plan,
      premium_expires_at: row.premium_expires_at,
      notes_used_this_month: row.notes_used_this_month,
      papers_used_this_month: row.papers_used_this_month,
      ...lim,
    };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        full_name: z.string().trim().min(1).max(100).optional(),
        mobile: z
          .string()
          .trim()
          .regex(/^[+0-9 -]{7,20}$/)
          .optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({
        ...(data.full_name ? { full_name: data.full_name } : {}),
        ...(data.mobile ? { mobile: data.mobile } : {}),
      })
      .eq("user_id", userId);
    if (error) {
      if (error.code === "23505") {
        return { ok: false as const, error: "That mobile number is already registered." };
      }
      return { ok: false as const, error: error.message };
    }
    return { ok: true as const };
  });

// Internal helper: consume a quota slot. Returns { ok, remaining, message }
export async function consumeQuota(
  userId: string,
  email: string | null,
  kind: "notes" | "papers",
) {
  const row = await getOrCreateProfile(userId, email);
  const isAdminEmail = (row.email ?? "").toLowerCase() === "kartikgautam626@gmail.com";
  const lim = limitsFor(row.plan, isAdminEmail);
  const used = kind === "notes" ? row.notes_used_this_month : row.papers_used_this_month;
  const max = kind === "notes" ? lim.notes_limit : lim.papers_limit;
  if (used >= max) {
    return {
      ok: false as const,
      remaining: 0,
      message:
        row.plan === "free"
          ? `You've used all ${max} free ${kind} this month. Upgrade to Premium for ${kind === "notes" ? PREMIUM_NOTES_LIMIT : PREMIUM_PAPERS_LIMIT}/month.`
          : `You've hit this month's limit of ${max} ${kind}. Resets on the 1st.`,
    };
  }
  const patch =
    kind === "notes"
      ? { notes_used_this_month: used + 1 }
      : { papers_used_this_month: used + 1 };
  await supabaseAdmin.from("profiles").update(patch).eq("user_id", userId);
  return { ok: true as const, remaining: max - used - 1, message: "" };
}
