import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callGeminiJSON } from "@/lib/gemini.server";
import type { Json } from "@/integrations/supabase/types";

type QuestionLite = {
  number: string;
  marks: number;
  question: string;
  options?: string[] | null;
  model_answer: string;
};

const GradeSchema = z.object({
  title: z.string().min(1).max(255),
  classLevel: z.string().min(1).max(10),
  subject: z.string().min(1).max(80),
  paper: z.unknown(),
  answers: z.record(z.string(), z.string()),
});

const gradeSchema = {
  type: "OBJECT",
  properties: {
    overall_feedback: { type: "STRING" },
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          number: { type: "STRING" },
          awarded: { type: "NUMBER" },
          feedback: { type: "STRING" },
        },
        required: ["number", "awarded", "feedback"],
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

/** Grade a student's self-test attempt with AI and persist it. */
export const gradeSelfTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => GradeSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return { ok: false as const, error: "AI is not configured." };

    const paper = data.paper as { sections?: Array<{ questions?: QuestionLite[] }> };
    const questions: Array<QuestionLite & { key: string }> = [];
    (paper.sections ?? []).forEach((sec, si) => {
      (sec.questions ?? []).forEach((q, qi) => questions.push({ ...q, key: `${si}.${qi}` }));
    });
    if (questions.length === 0) return { ok: false as const, error: "This paper has no questions." };

    const maxScore = questions.reduce((s, q) => s + (Number(q.marks) || 0), 0);

    const items = questions.map((q) => ({
      number: q.number,
      marks: q.marks,
      question: q.question,
      options: q.options ?? undefined,
      model_answer: q.model_answer,
      student_answer: data.answers[q.key] ?? "(no answer)",
    }));

    const systemPrompt = `You are a strict but fair CBSE Class ${data.classLevel} ${data.subject} examiner.
Grade each answer against the model answer and the marks available.
Award partial marks where deserved. "awarded" must be between 0 and the question's marks.
For MCQs, the student_answer is the chosen option text; award full marks only if it matches the correct option, else 0.
Give one short, constructive line of feedback per question (what was missing or done well).
Then give 2-4 sentences of overall_feedback summarising strengths and what to improve.
Output STRICT JSON matching the schema. No markdown.`;

    const userPrompt = `Grade these answers:\n\n${JSON.stringify(items, null, 1)}`;

    const requestBody = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: gradeSchema,
        temperature: 0.2,
      },
    });

    let res: Response;
    try {
      res = await fetchGeminiWithRetry(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`,
        requestBody,
      );
    } catch (e) {
      console.error("grade fetch failed", e);
      return { ok: false as const, error: "AI is busy right now. Please try again." };
    }
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.error("grade gemini error", res.status, t.slice(0, 400));
      if (res.status === 429) return { ok: false as const, error: "AI rate limit hit. Retry in a minute." };
      return { ok: false as const, error: `AI error (${res.status}). Please try again.` };
    }
    const json = (await res.json()) as any;
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    let parsed: { overall_feedback: string; results: Array<{ number: string; awarded: number; feedback: string }> };
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false as const, error: "AI returned malformed review. Try again." };
    }

    const byNumber = new Map(parsed.results.map((r) => [r.number, r]));
    let score = 0;
    const feedback = questions.map((q, idx) => {
      const r = parsed.results[idx] ?? byNumber.get(q.number);
      const awarded = Math.max(0, Math.min(Number(q.marks) || 0, Number(r?.awarded) || 0));
      score += awarded;
      return {
        number: q.number,
        question: q.question,
        marks: q.marks,
        awarded,
        student_answer: data.answers[q.key] ?? "",
        model_answer: q.model_answer,
        feedback: r?.feedback ?? "",
      };
    });

    const aiFeedback = { overall: parsed.overall_feedback ?? "", items: feedback };

    const { data: row, error } = await supabase
      .from("self_attempts")
      .insert({
        user_id: userId,
        title: data.title,
        subject: data.subject,
        class_level: data.classLevel,
        paper: data.paper as Json,
        answers: data.answers as Json,
        score,
        max_score: maxScore,
        ai_feedback: aiFeedback as Json,
      })
      .select("id")
      .single();
    if (error) {
      console.error(error);
      return { ok: false as const, error: "Graded, but could not save the attempt." };
    }

    return {
      ok: true as const,
      id: row.id,
      score,
      maxScore,
      overall: aiFeedback.overall,
      results: feedback,
    };
  });

/** List the current user's self-test attempts (newest first). */
export const listMyAttempts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data, error } = await supabase
      .from("self_attempts")
      .select("id,title,subject,class_level,score,max_score,created_at")
      .order("created_at", { ascending: false });
    if (error) return { ok: false as const, error: "Could not load your attempts." };
    return { ok: true as const, items: data };
  });

/** Get one attempt with full feedback. */
export const getAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("self_attempts")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error || !row) return { ok: false as const, error: "Attempt not found." };
    return { ok: true as const, attempt: row };
  });

/** Delete an attempt. */
export const deleteAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { error } = await supabase.from("self_attempts").delete().eq("id", data.id);
    if (error) return { ok: false as const, error: "Could not delete." };
    return { ok: true as const };
  });