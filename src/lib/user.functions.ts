import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getOrCreateProfile, limitsFor } from "./user.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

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
