import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function genCode(len = 6) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < len; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)];
  return s;
}

/** Returns whether the current user is a registered teacher. */
export const myTeacherStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase
      .from("teachers")
      .select("id, full_name, verified")
      .eq("user_id", userId)
      .maybeSingle();
    return { isTeacher: !!data, teacher: data ?? null };
  });

/** Self-signup as a teacher. */
export const becomeTeacher = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ full_name: z.string().min(2).max(120) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context;
    const email = typeof claims.email === "string" ? claims.email : null;
    const { error } = await supabase
      .from("teachers")
      .upsert(
        { user_id: userId, full_name: data.full_name, email, verified: true },
        { onConflict: "user_id" },
      );
    if (error) {
      console.error(error);
      return { ok: false as const, error: "Could not register you as a teacher." };
    }
    return { ok: true as const };
  });

const CreateClassSchema = z.object({
  name: z.string().min(2).max(120),
  subject: z.string().max(60).optional().nullable(),
  class_level: z.string().max(10).optional().nullable(),
  description: z.string().max(500).optional().nullable(),
});

export const createClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateClassSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const status = await supabase.from("teachers").select("id").eq("user_id", userId).maybeSingle();
    if (!status.data) return { ok: false as const, error: "Only teachers can create classes." };

    let code = genCode();
    let row = null;
    let lastErr: string | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const res = await supabase
        .from("classes")
        .insert({
          name: data.name,
          subject: data.subject || null,
          class_level: data.class_level || null,
          description: data.description || null,
          owner_id: userId,
          join_code: code,
        })
        .select("*")
        .single();
      if (!res.error) {
        row = res.data;
        break;
      }
      lastErr = res.error.message;
      if (res.error.message.toLowerCase().includes("duplicate")) {
        code = genCode();
        continue;
      }
      break;
    }
    if (!row) {
      console.error(lastErr);
      return { ok: false as const, error: "Could not create the class." };
    }
    // Add the teacher as a member too (so they appear in roster queries)
    await supabase.from("class_members").insert({
      class_id: row.id,
      user_id: userId,
      role: "teacher",
    });
    return { ok: true as const, classRow: row };
  });

/** Classes the user owns (teacher) or is enrolled in (student). */
export const listMyClasses = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [owned, memberships] = await Promise.all([
      supabase.from("classes").select("*").eq("owner_id", userId).order("created_at", { ascending: false }),
      supabase.from("class_members").select("class_id, role").eq("user_id", userId),
    ]);
    const ownedIds = new Set((owned.data ?? []).map((c) => c.id));
    const studentClassIds = (memberships.data ?? [])
      .filter((m) => m.role === "student" && !ownedIds.has(m.class_id))
      .map((m) => m.class_id);
    let enrolled: typeof owned.data = [];
    if (studentClassIds.length) {
      const res = await supabase.from("classes").select("*").in("id", studentClassIds);
      enrolled = res.data ?? [];
    }
    return {
      ok: true as const,
      teaching: owned.data ?? [],
      enrolled: enrolled ?? [],
    };
  });

export const getClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: cls, error } = await supabase
      .from("classes")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !cls) return { ok: false as const, error: "Class not found." };
    const isTeacher = cls.owner_id === userId;
    const { data: members } = await supabase
      .from("class_members")
      .select("id, user_id, role, full_name, email, student_no, created_at")
      .eq("class_id", data.id)
      .order("created_at", { ascending: true });
    return { ok: true as const, classRow: cls, members: members ?? [], isTeacher };
  });

/** Student joins a class by its code. */
export const joinClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({
      code: z.string().min(4).max(12),
      full_name: z.string().min(1).max(120),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { userId, claims } = context;
    const email = typeof claims.email === "string" ? claims.email : null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const code = data.code.trim().toUpperCase();
    const { data: cls } = await supabaseAdmin
      .from("classes")
      .select("id, name")
      .eq("join_code", code)
      .maybeSingle();
    if (!cls) return { ok: false as const, error: "No class found for that code." };
    if (cls && (await supabaseAdmin.from("classes").select("owner_id").eq("id", cls.id).single()).data?.owner_id === userId) {
      return { ok: false as const, error: "You own this class already." };
    }
    const { error } = await supabaseAdmin.from("class_members").upsert(
      {
        class_id: cls.id,
        user_id: userId,
        role: "student",
        full_name: data.full_name,
        email,
      },
      { onConflict: "class_id,user_id" },
    );
    if (error) {
      console.error(error);
      return { ok: false as const, error: "Could not join the class." };
    }
    return { ok: true as const, classId: cls.id, name: cls.name };
  });

export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ memberId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("class_members").delete().eq("id", data.memberId);
    if (error) return { ok: false as const, error: "Could not remove member." };
    return { ok: true as const };
  });

export const deleteClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("classes").delete().eq("id", data.id);
    if (error) return { ok: false as const, error: "Could not delete the class." };
    return { ok: true as const };
  });