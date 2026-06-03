import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function assertSuperAdmin(userId: string) {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (!data) throw new Error("Forbidden");
}

function schoolCode(name: string) {
  const base = name
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase()
    .slice(0, 4)
    .padEnd(3, "X");
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 4; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${base}-${s}`;
}

const CreateSchoolSchema = z.object({
  name: z.string().min(2).max(120),
  kind: z.enum(["school", "institute"]).default("school"),
  principal_name: z.string().max(120).optional().nullable(),
  contact_email: z.string().email().max(255).optional().or(z.literal("")).nullable(),
  contact_phone: z.string().max(30).optional().or(z.literal("")).nullable(),
  city: z.string().max(120).optional().or(z.literal("")).nullable(),
  plan: z.string().max(40).default("standard"),
});

export const listSchools = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSuperAdmin(context.userId);
    const { data: schools, error } = await supabaseAdmin
      .from("institutions")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const { data: members } = await supabaseAdmin
      .from("institution_members")
      .select("institution_id, role");

    const counts: Record<string, { teachers: number; students: number; admins: number }> = {};
    for (const m of members ?? []) {
      const c = (counts[m.institution_id] ??= { teachers: 0, students: 0, admins: 0 });
      if (m.role === "teacher") c.teachers++;
      else if (m.role === "student") c.students++;
      else if (m.role === "school_admin") c.admins++;
    }

    return {
      schools: (schools ?? []).map((s) => ({
        ...s,
        counts: counts[s.id] ?? { teachers: 0, students: 0, admins: 0 },
      })),
    };
  });

export const createSchool = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateSchoolSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.userId);
    let code = schoolCode(data.name);
    for (let attempt = 0; attempt < 5; attempt++) {
      const { data: exists } = await supabaseAdmin
        .from("institutions").select("id").eq("code", code).maybeSingle();
      if (!exists) break;
      code = schoolCode(data.name);
    }
    const { data: row, error } = await supabaseAdmin
      .from("institutions")
      .insert({
        name: data.name,
        code,
        kind: data.kind,
        principal_name: data.principal_name || null,
        contact_email: data.contact_email || null,
        contact_phone: data.contact_phone || null,
        city: data.city || null,
        plan: data.plan,
        created_by: context.userId,
      })
      .select("*")
      .single();
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, school: row };
  });

export const updateSchool = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    CreateSchoolSchema.partial().extend({ id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.userId);
    const { id, ...rest } = data;
    const { error } = await supabaseAdmin.from("institutions").update(rest).eq("id", id);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const setSchoolStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), status: z.enum(["active", "suspended"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.userId);
    const { error } = await supabaseAdmin
      .from("institutions").update({ status: data.status }).eq("id", data.id);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const deleteSchool = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.userId);
    const { error } = await supabaseAdmin.from("institutions").delete().eq("id", data.id);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

const CreateSchoolAdminSchema = z.object({
  institution_id: z.string().uuid(),
  email: z.string().email().max(255),
  password: z.string().min(8).max(72),
  full_name: z.string().min(1).max(120),
});

export const createSchoolAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateSchoolAdminSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context.userId);

    // Create or find the auth user
    let userId: string | null = null;
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (createErr) {
      // user may already exist — look them up
      const { data: list } = await supabaseAdmin.auth.admin.listUsers();
      const existing = list?.users.find((u) => u.email?.toLowerCase() === data.email.toLowerCase());
      if (!existing) return { ok: false as const, error: createErr.message };
      userId = existing.id;
    } else {
      userId = created.user.id;
    }

    const { error: memberErr } = await supabaseAdmin.from("institution_members").insert({
      institution_id: data.institution_id,
      user_id: userId,
      role: "school_admin",
      full_name: data.full_name,
      email: data.email,
    });
    if (memberErr && !memberErr.message.includes("duplicate")) {
      return { ok: false as const, error: memberErr.message };
    }
    return { ok: true as const };
  });
