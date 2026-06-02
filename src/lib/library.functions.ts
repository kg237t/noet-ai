import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

const SaveSchema = z.object({
  title: z.string().min(1).max(255),
  source: z.enum(["upload", "ncert"]),
  classLevel: z.string().min(1).max(10),
  subject: z.string().min(1).max(60),
  contentHash: z.string().max(128).nullable().optional(),
  notes: z.unknown(),
  examQuestions: z.unknown().nullable().optional(),
  kind: z.enum(["study", "paper", "doc"]).default("study"),
});

const UpdateNoteSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(255),
  notes: z.unknown(),
});

const SavePaperSchema = z.object({
  title: z.string().min(1).max(255),
  classLevel: z.string().min(1).max(10),
  subject: z.string().min(1).max(60),
  paper: z.unknown(),
});

const CreateDocSchema = z.object({
  title: z.string().min(1).max(255),
  html: z.string().max(200_000).default(""),
});

export const saveNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SaveSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("saved_notes")
      .insert({
        user_id: userId,
        title: data.title,
        source: data.source,
        class_level: data.classLevel,
        subject: data.subject,
        content_hash: data.contentHash ?? null,
        notes: data.notes as Json,
        exam_questions: (data.examQuestions ?? null) as Json,
        kind: data.kind,
      })
      .select("id")
      .single();
    if (error) {
      console.error(error);
      return { ok: false as const, error: "Could not save your notes." };
    }
    return { ok: true as const, id: row.id };
  });

export const savePaper = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SavePaperSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("saved_notes")
      .insert({
        user_id: userId,
        title: data.title,
        source: "ncert",
        class_level: data.classLevel,
        subject: data.subject,
        notes: data.paper as Json,
        kind: "paper",
      })
      .select("id")
      .single();
    if (error) {
      console.error(error);
      return { ok: false as const, error: "Could not save this paper." };
    }
    return { ok: true as const, id: row.id };
  });

export const createDoc = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateDocSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row, error } = await supabase
      .from("saved_notes")
      .insert({
        user_id: userId,
        title: data.title,
        source: "upload",
        class_level: "-",
        subject: "Personal",
        notes: { html: data.html } as Json,
        kind: "doc",
      })
      .select("id")
      .single();
    if (error) {
      console.error(error);
      return { ok: false as const, error: "Could not create this note." };
    }
    return { ok: true as const, id: row.id };
  });

export const listMyNotes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("saved_notes")
      .select("id,title,source,class_level,subject,kind,created_at")
      .order("created_at", { ascending: false });
    if (error) return { ok: false as const, error: "Could not load your library." };
    return { ok: true as const, items: data };
  });

export const getNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("saved_notes")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !row) return { ok: false as const, error: "Not found." };
    return { ok: true as const, note: row };
  });

export const updateSavedNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => UpdateNoteSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("saved_notes")
      .update({
        title: data.title,
        notes: data.notes as Json,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (error) return { ok: false as const, error: "Could not update these notes." };
    return { ok: true as const };
  });

export const deleteNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("saved_notes").delete().eq("id", data.id);
    if (error) return { ok: false as const, error: "Could not delete." };
    return { ok: true as const };
  });

export const updateExamQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), examQuestions: z.unknown() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase
      .from("saved_notes")
      .update({ exam_questions: data.examQuestions as Json })
      .eq("id", data.id);
    if (error) return { ok: false as const, error: "Could not update." };
    return { ok: true as const };
  });
