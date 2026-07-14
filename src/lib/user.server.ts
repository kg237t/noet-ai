import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const FREE_NOTES_LIMIT = 5;
export const FREE_PAPERS_LIMIT = 10;
export const PREMIUM_NOTES_LIMIT = 35;
export const PREMIUM_PAPERS_LIMIT = 50;

export function limitsFor(plan: string, unlimited: boolean) {
  if (unlimited || plan === "unlimited") {
    return { notes_limit: 999_999, papers_limit: 999_999 };
  }
  if (plan === "premium") {
    return { notes_limit: PREMIUM_NOTES_LIMIT, papers_limit: PREMIUM_PAPERS_LIMIT };
  }
  return { notes_limit: FREE_NOTES_LIMIT, papers_limit: FREE_PAPERS_LIMIT };
}

export async function getOrCreateProfile(userId: string, email: string | null) {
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

export async function consumeQuota(
  userId: string,
  email: string | null,
  kind: "notes" | "papers",
  units = 1,
) {
  const row = await getOrCreateProfile(userId, email);
  const isAdminEmail = (row.email ?? "").toLowerCase() === "kartikgautam626@gmail.com";
  const lim = limitsFor(row.plan, isAdminEmail);
  const used = kind === "notes" ? row.notes_used_this_month : row.papers_used_this_month;
  const max = kind === "notes" ? lim.notes_limit : lim.papers_limit;
  if (used + units > max) {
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
      ? { notes_used_this_month: used + units }
      : { papers_used_this_month: used + units };
  await supabaseAdmin.from("profiles").update(patch).eq("user_id", userId);
  return { ok: true as const, remaining: max - used - units, message: "" };
}

export async function updateProfileFields(
  userId: string,
  patch: { full_name?: string; mobile?: string; avatar_emoji?: string; class_level?: string },
) {
  const { error } = await supabaseAdmin
    .from("profiles")
    .update({
      ...(patch.full_name ? { full_name: patch.full_name } : {}),
      ...(patch.mobile ? { mobile: patch.mobile } : {}),
      ...(patch.avatar_emoji ? { avatar_emoji: patch.avatar_emoji } : {}),
      ...(patch.class_level ? { class_level: patch.class_level } : {}),
    })
    .eq("user_id", userId);
  return { error };
}
