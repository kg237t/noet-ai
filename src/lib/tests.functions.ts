import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callGeminiJSON } from "@/lib/gemini.server";
import type { Json } from "@/integrations/supabase/types";

type QuestionLite = {
  number?: string;
  marks?: number;
  question: string;
  options?: string[] | null;
  model_answer?: string;
};
type PaperLite = {
  meta?: { title?: string; time_minutes?: number };
  sections?: Array<{ questions?: QuestionLite[] }>;
};

/* ----------------------------- AI grading ----------------------------- */

const gradeSchema = {
  type: "OBJECT",
  properties: {
    overall_feedback: { type: "STRING" },
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          awarded: { type: "NUMBER" },
          feedback: { type: "STRING" },
        },
        required: ["awarded", "feedback"],
      },
    },
  },
  required: ["overall_feedback", "results"],
};

async function fetchGeminiWithRetry(url: string, body: string): Promise<Response> {
  const delays = [0, 800, 2400];
  let last: unknown;
  for (let i = 0; i < delays.length; i++) {
    if (delays[i]) await new Promise((r) => setTimeout(r, delays[i]));
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 45_000);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: ctrl.signal,
      });
      clearTimeout(t);
      if (res.ok) return res;
      if (res.status >= 500 || res.status === 429) {
        last = new Error(`upstream ${res.status}`);
        continue;
      }
      return res;
    } catch (e) {
      last = e;
    }
  }
  throw last ?? new Error("network");
}

type GradedItem = {
  id: string;
  question: string;
  marks: number;
  awarded: number;
  student_answer: string;
  model_answer: string;
  feedback: string;
};

async function aiGrade(
  classLevel: string,
  subject: string,
  questions: Array<{ id: string; prompt: string; marks: number; options: string[] | null; model_answer: string | null }>,
  answers: Record<string, string>,
): Promise<{ ok: true; score: number; maxScore: number; overall: string; items: GradedItem[] } | { ok: false; error: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { ok: false, error: "AI is not configured." };

  const maxScore = questions.reduce((s, q) => s + (Number(q.marks) || 0), 0);
  const items = questions.map((q) => ({
    marks: q.marks,
    question: q.prompt,
    options: q.options ?? undefined,
    model_answer: q.model_answer ?? "",
    student_answer: answers[q.id] ?? "(no answer)",
  }));

  const systemPrompt = `You are a strict but fair CBSE Class ${classLevel} ${subject} examiner.
Grade each answer against the model answer and the marks available, in the SAME ORDER given.
Award partial marks where deserved. "awarded" must be between 0 and the question's marks.
For MCQs, the student_answer is the chosen option text; award full marks only if it matches the correct option, else 0.
Give one short, constructive line of feedback per question.
Then give 2-4 sentences of overall_feedback summarising strengths and what to improve.
Output STRICT JSON matching the schema, with one result per question in order. No markdown.`;

  const requestBody = JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: "user", parts: [{ text: `Grade these answers:\n\n${JSON.stringify(items, null, 1)}` }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: gradeSchema, temperature: 0.2 },
  });

  let res: Response;
  try {
    res = await fetchGeminiWithRetry(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`,
      requestBody,
    );
  } catch (e) {
    console.error("test grade fetch failed", e);
    return { ok: false, error: "AI is busy right now. Please try again." };
  }
  if (!res.ok) {
    if (res.status === 429) return { ok: false, error: "AI rate limit hit. Retry in a minute." };
    return { ok: false, error: `AI error (${res.status}). Please try again.` };
  }
  const json = (await res.json()) as any;
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  let parsed: { overall_feedback: string; results: Array<{ awarded: number; feedback: string }> };
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "AI returned malformed review. Try again." };
  }

  let score = 0;
  const graded: GradedItem[] = questions.map((q, idx) => {
    const r = parsed.results?.[idx];
    const awarded = Math.max(0, Math.min(Number(q.marks) || 0, Number(r?.awarded) || 0));
    score += awarded;
    return {
      id: q.id,
      question: q.prompt,
      marks: q.marks,
      awarded,
      student_answer: answers[q.id] ?? "",
      model_answer: q.model_answer ?? "",
      feedback: r?.feedback ?? "",
    };
  });

  return { ok: true, score, maxScore, overall: parsed.overall_feedback ?? "", items: graded };
}

/* ----------------------------- Server fns ----------------------------- */

const CreateFromPaperSchema = z.object({
  classId: z.string().uuid(),
  title: z.string().min(1).max(255),
  classLevel: z.string().max(10).optional().nullable(),
  subject: z.string().max(80).optional().nullable(),
  durationMinutes: z.number().int().min(5).max(360).default(60),
  paper: z.unknown(),
});

/** Teacher: turn a generated paper into an assigned, published class test. */
export const createTestFromPaper = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateFromPaperSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const paper = data.paper as PaperLite;
    const flat: QuestionLite[] = [];
    for (const sec of paper.sections ?? []) for (const q of sec.questions ?? []) flat.push(q);
    if (flat.length === 0) return { ok: false as const, error: "This paper has no questions." };
    const totalMarks = flat.reduce((s, q) => s + (Number(q.marks) || 0), 0);

    const { data: test, error } = await supabase
      .from("tests")
      .insert({
        class_id: data.classId,
        created_by: userId,
        title: data.title,
        class_level: data.classLevel || null,
        subject: data.subject || null,
        status: "published",
        duration_minutes: data.durationMinutes,
        total_marks: totalMarks,
      })
      .select("id")
      .single();
    if (error || !test) {
      console.error(error);
      return { ok: false as const, error: "Could not create the test. Are you the class teacher?" };
    }

    const rows = flat.map((q, idx) => ({
      test_id: test.id,
      idx,
      kind: q.options && q.options.length > 0 ? "mcq" : "subjective",
      prompt: q.question,
      options: (q.options ?? null) as Json,
      marks: Number(q.marks) || 1,
      model_answer: q.model_answer ?? null,
    }));
    const ins = await supabase.from("test_questions").insert(rows);
    if (ins.error) {
      console.error(ins.error);
      await supabase.from("tests").delete().eq("id", test.id);
      return { ok: false as const, error: "Could not save the questions." };
    }
    return { ok: true as const, testId: test.id };
  });

/** List the tests for a class, with the current user's submission status. */
export const listClassTests = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ classId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: tests, error } = await supabase
      .from("tests")
      .select("id,title,subject,class_level,status,duration_minutes,total_marks,created_at")
      .eq("class_id", data.classId)
      .order("created_at", { ascending: false });
    if (error) return { ok: false as const, error: "Could not load tests." };
    const ids = (tests ?? []).map((t) => t.id);
    let subs: Array<{ test_id: string; student_id: string; score: number | null; max_score: number | null }> = [];
    if (ids.length) {
      const r = await supabase.from("test_submissions").select("test_id,student_id,score,max_score").in("test_id", ids);
      subs = r.data ?? [];
    }
    const mine = new Map(subs.filter((s) => s.student_id === userId).map((s) => [s.test_id, s]));
    const counts = new Map<string, number>();
    for (const s of subs) counts.set(s.test_id, (counts.get(s.test_id) ?? 0) + 1);
    const items = (tests ?? []).map((t) => ({
      ...t,
      mySubmission: mine.get(t.id) ?? null,
      submissionCount: counts.get(t.id) ?? 0,
    }));
    return { ok: true as const, items };
  });

/** Student: fetch a test for taking (answers stripped) plus any existing submission. */
export const getTestForTaking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ testId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: test, error } = await supabase
      .from("tests")
      .select("id,title,subject,class_level,duration_minutes,total_marks,status")
      .eq("id", data.testId)
      .maybeSingle();
    if (error || !test) return { ok: false as const, error: "Test not found." };
    const { data: qs } = await supabase
      .from("test_questions")
      .select("id,idx,kind,prompt,options,marks")
      .eq("test_id", data.testId)
      .order("idx", { ascending: true });
    const { data: existing } = await supabase
      .from("test_submissions")
      .select("id,score,max_score,ai_feedback,status,submitted_at")
      .eq("test_id", data.testId)
      .eq("student_id", userId)
      .maybeSingle();
    return { ok: true as const, test, questions: qs ?? [], submission: existing ?? null };
  });

/** Student: submit answers, AI-grade and persist. */
export const submitTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ testId: z.string().uuid(), answers: z.record(z.string(), z.string()) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: test } = await supabase
      .from("tests")
      .select("id,class_level,subject")
      .eq("id", data.testId)
      .maybeSingle();
    if (!test) return { ok: false as const, error: "Test not found." };

    const existing = await supabase
      .from("test_submissions")
      .select("id")
      .eq("test_id", data.testId)
      .eq("student_id", userId)
      .maybeSingle();
    if (existing.data) return { ok: false as const, error: "You have already submitted this test." };

    const { data: qs } = await supabase
      .from("test_questions")
      .select("id,prompt,marks,options,model_answer")
      .eq("test_id", data.testId)
      .order("idx", { ascending: true });
    if (!qs || qs.length === 0) return { ok: false as const, error: "This test has no questions." };

    const graded = await aiGrade(
      test.class_level ?? "10",
      test.subject ?? "General",
      qs.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        marks: Number(q.marks) || 0,
        options: (q.options as string[] | null) ?? null,
        model_answer: q.model_answer,
      })),
      data.answers,
    );
    if (!graded.ok) return { ok: false as const, error: graded.error };

    const { error } = await supabase.from("test_submissions").insert({
      test_id: data.testId,
      student_id: userId,
      answers: data.answers as Json,
      score: graded.score,
      max_score: graded.maxScore,
      ai_feedback: { overall: graded.overall, items: graded.items } as Json,
      status: "reviewed",
      reviewed_at: new Date().toISOString(),
    });
    if (error) {
      console.error(error);
      return { ok: false as const, error: "Graded, but could not save the submission." };
    }
    return { ok: true as const, score: graded.score, maxScore: graded.maxScore };
  });

/** Student: review own submission for a test. */
export const getMySubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ testId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: test } = await supabase
      .from("tests")
      .select("title,subject,class_level")
      .eq("id", data.testId)
      .maybeSingle();
    const { data: sub, error } = await supabase
      .from("test_submissions")
      .select("score,max_score,ai_feedback,submitted_at")
      .eq("test_id", data.testId)
      .eq("student_id", userId)
      .maybeSingle();
    if (error || !sub) return { ok: false as const, error: "No submission found." };
    return { ok: true as const, test: test ?? null, submission: sub };
  });

/** Teacher: all submissions for a test + analytics. */
export const getTestResults = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ testId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: test } = await supabase
      .from("tests")
      .select("id,class_id,title,subject,class_level,total_marks,duration_minutes,status")
      .eq("id", data.testId)
      .maybeSingle();
    if (!test) return { ok: false as const, error: "Test not found." };
    const { data: subs } = await supabase
      .from("test_submissions")
      .select("id,student_id,score,max_score,ai_feedback,status,submitted_at")
      .eq("test_id", data.testId);
    const { data: members } = await supabase
      .from("class_members")
      .select("user_id,full_name,email,role")
      .eq("class_id", test.class_id);
    const nameById = new Map((members ?? []).map((m) => [m.user_id, m]));
    const rows = (subs ?? []).map((s) => ({
      id: s.id,
      student_id: s.student_id,
      name: nameById.get(s.student_id)?.full_name ?? "Student",
      email: nameById.get(s.student_id)?.email ?? null,
      score: s.score,
      max_score: s.max_score,
      submitted_at: s.submitted_at,
      ai_feedback: s.ai_feedback,
    }));
    const studentCount = (members ?? []).filter((m) => m.role === "student").length;
    return { ok: true as const, test, rows, studentCount };
  });

/** Teacher: delete a test (cascades questions/submissions). */
export const deleteTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ testId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    await supabase.from("test_questions").delete().eq("test_id", data.testId);
    await supabase.from("test_submissions").delete().eq("test_id", data.testId);
    const { error } = await supabase.from("tests").delete().eq("id", data.testId);
    if (error) return { ok: false as const, error: "Could not delete the test." };
    return { ok: true as const };
  });