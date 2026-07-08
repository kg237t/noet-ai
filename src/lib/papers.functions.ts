import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHash } from "crypto";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { consumeQuota } from "./user.server";
import { callGeminiJSON } from "@/lib/gemini.server";

const Input = z.object({
  classLevel: z.string().min(1).max(3),
  subject: z.string().min(1).max(60),
  chapterTexts: z
    .array(
      z.object({
        title: z.string().min(1).max(200),
        text: z.string().min(50).max(60_000),
      }),
    )
    .min(1)
    .max(10),
  paperType: z.enum(["board", "practice"]).default("board"),
});

const paperSchema = {
  type: "OBJECT",
  properties: {
    meta: {
      type: "OBJECT",
      properties: {
        title: { type: "STRING" },
        max_marks: { type: "INTEGER" },
        time_minutes: { type: "INTEGER" },
        general_instructions: { type: "ARRAY", items: { type: "STRING" } },
      },
      required: ["title", "max_marks", "time_minutes", "general_instructions"],
    },
    sections: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" }, // "Section A"
          description: { type: "STRING" }, // marks scheme description
          questions: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                number: { type: "STRING" },
                marks: { type: "INTEGER" },
                question: { type: "STRING" },
                options: { type: "ARRAY", items: { type: "STRING" } },
                model_answer: { type: "STRING" },
              },
              required: ["number", "marks", "question", "model_answer"],
            },
          },
        },
        required: ["name", "description", "questions"],
      },
    },
  },
  required: ["meta", "sections"],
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
      return res; // 4xx
    } catch (e) {
      last = e;
    }
  }
  throw last ?? new Error("network");
}

export const generateQuestionPaper = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const { userId, claims } = context;
    const email = (claims as any)?.email ?? null;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return { ok: false as const, error: "AI is not configured." };

    const hash = createHash("sha256")
      .update(
        JSON.stringify({
          c: data.classLevel,
          s: data.subject,
          p: data.paperType,
          t: data.chapterTexts.map((c) => c.title),
        }),
      )
      .digest("hex");

    const cacheKey = `paper:${hash}`;
    // Cache lookup FIRST — cached papers don't consume quota
    const { data: cached } = await supabaseAdmin
      .from("cached_notes")
      .select("notes")
      .eq("content_hash", cacheKey)
      .eq("kind", "question_paper")
      .maybeSingle();
    if (cached?.notes) {
      return { ok: true as const, paper: cached.notes as any, cached: true };
    }

    // Quota — only for fresh generations
    const q = await consumeQuota(userId, email, "papers");
    if (!q.ok) return { ok: false as const, error: q.message };

    const isBoard =
      data.paperType === "board" && (data.classLevel === "10" || data.classLevel === "12");

    const systemPrompt = `You are a senior CBSE Class ${data.classLevel} ${data.subject} paper-setter with deep knowledge of CBSE Previous Year Questions (PYQs).
Produce a complete question paper modelled exactly on the CBSE Class ${data.classLevel} board paper format used in recent years and the latest CBSE sample paper${isBoard ? " for the current academic session" : ""}.

CRITICAL — Question sourcing:
- AT LEAST 70% of questions MUST be Previous Year Questions (PYQs) from actual CBSE board exams of the last 10 years.
- For each PYQ, append a tag like " [PYQ 2023]" or " [PYQ 2022 Compartment]" at the END of the question text so students know it's a real board question.
- The remaining 30% should be CBSE sample-paper-style questions or high-probability predictions following CBSE patterns exactly.
- Do NOT invent questions out of style — every question must be indistinguishable from a real CBSE board question.

Hard rules:
- max_marks: ${data.classLevel === "10" ? "80" : data.classLevel === "12" ? "70" : "40"}.
- time_minutes: 180 for Class 10/12 board paper; 90 otherwise.
- Use five sections labelled "Section A" (VSA / MCQ 1-mark), "Section B" (SA-I 2-mark), "Section C" (SA-II 3-mark), "Section D" (LA 5-mark), "Section E" (Case-study 4-mark).
- Each section's description must specify the count and marks.
- Question numbers must be globally sequential (1, 2, 3, ..., not restart per section).
- For MCQs include 4 options.
- For case-study questions, embed 3 sub-questions inside the question text.
- Cover ALL the supplied chapters proportionally.
- Provide a complete board-ready model answer for every question (step-by-step for numericals, point-wise for theory).
- general_instructions: include 6-8 standard CBSE instruction lines.

Output STRICT JSON matching the provided schema. No markdown, no commentary.`;

    const userPrompt = `Chapters to cover:\n\n${data.chapterTexts
      .map((c, i) => `### Chapter ${i + 1}: ${c.title}\n${c.text.slice(0, 5000)}`)
      .join("\n\n---\n\n")}`;

    const requestBody = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: paperSchema,
        temperature: 0.4,
      },
    });

    let res: Response;
    try {
      res = await fetchGeminiWithRetry(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`,
        requestBody,
      );
    } catch (e) {
      console.error("gemini fetch failed after retries", e);
      // Refund the quota slot we consumed since generation failed
      await refundQuota(userId, "papers");
      return { ok: false as const, error: "AI is busy right now. Please try again in a moment." };
    }
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.error("gemini error", res.status, t.slice(0, 500));
      await refundQuota(userId, "papers");
      if (res.status === 429) {
        return { ok: false as const, error: "AI rate limit hit. Please retry in a minute." };
      }
      return { ok: false as const, error: `AI error (${res.status}). Please try again.` };
    }
    const json = (await res.json()) as any;
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      await refundQuota(userId, "papers");
      return { ok: false as const, error: "AI returned no content. Try again." };
    }
    let paper: any;
    try {
      paper = JSON.parse(text);
    } catch {
      await refundQuota(userId, "papers");
      return { ok: false as const, error: "AI returned malformed paper. Try again." };
    }

    // Cache (best effort)
    await supabaseAdmin
      .from("cached_notes")
      .upsert({ content_hash: cacheKey, kind: "question_paper", notes: paper })
      .then(() => null, (e) => console.error("paper cache failed", e));

    return { ok: true as const, paper, cached: false };
  });

// Refund a previously-consumed quota slot when generation fails
async function refundQuota(userId: string, kind: "notes" | "papers") {
  try {
    if (kind === "notes") {
      const { data: row } = await supabaseAdmin
        .from("profiles")
        .select("notes_used_this_month")
        .eq("user_id", userId)
        .maybeSingle();
      const current = row?.notes_used_this_month ?? 0;
      if (current > 0) {
        await supabaseAdmin
          .from("profiles")
          .update({ notes_used_this_month: current - 1 })
          .eq("user_id", userId);
      }
    } else {
      const { data: row } = await supabaseAdmin
        .from("profiles")
        .select("papers_used_this_month")
        .eq("user_id", userId)
        .maybeSingle();
      const current = row?.papers_used_this_month ?? 0;
      if (current > 0) {
        await supabaseAdmin
          .from("profiles")
          .update({ papers_used_this_month: current - 1 })
          .eq("user_id", userId);
      }
    }
  } catch (e) {
    console.error("refundQuota failed", e);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// AI suggestions for paper editor
// ─────────────────────────────────────────────────────────────────────────────

const SuggestInput = z.object({
  classLevel: z.string().min(1).max(3),
  subject: z.string().min(1).max(60),
  sectionName: z.string().min(1).max(40),
  sectionHint: z.string().max(200).optional(),
  marks: z.number().int().min(1).max(10).default(1),
  type: z.enum(["MCQ", "SA", "LA", "CaseStudy"]).default("SA"),
  count: z.number().int().min(1).max(5).default(3),
  existingQuestions: z.array(z.string().max(800)).max(60).default([]),
  chapterTitles: z.array(z.string().max(200)).max(20).default([]),
});

const suggestionsSchema = {
  type: "OBJECT",
  properties: {
    suggestions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          question: { type: "STRING" },
          marks: { type: "INTEGER" },
          options: { type: "ARRAY", items: { type: "STRING" } },
          model_answer: { type: "STRING" },
          why_suggested: { type: "STRING" },
        },
        required: ["question", "marks", "model_answer", "why_suggested"],
      },
    },
  },
  required: ["suggestions"],
};

export const suggestPaperQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SuggestInput.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return { ok: false as const, error: "AI is not configured." };

    const typeNote =
      data.type === "MCQ"
        ? "Each question MUST be a 4-option MCQ. Always include exactly 4 plausible options."
        : data.type === "CaseStudy"
          ? "Each question MUST be a case-study with a short passage and 3 sub-questions embedded inside the question text."
          : data.type === "LA"
            ? "Each question MUST be a long-answer (5-mark style) requiring detailed step-by-step or point-wise answers."
            : "Each question MUST be short-answer style appropriate to the marks.";

    const systemPrompt = `You are a CBSE Class ${data.classLevel} ${data.subject} paper-setter.
Suggest ${data.count} NEW question(s) for ${data.sectionName} (${data.marks} marks each).
${typeNote}
Prefer Previous Year Question (PYQ) style — if a real CBSE PYQ fits, append " [PYQ <year>]" to the question text.
Do NOT repeat any of the existing questions provided. Stay within the supplied chapters.
For every suggestion include a complete board-ready model_answer and a short why_suggested (1 line) explaining its exam value.
Return STRICT JSON.`;

    const userPrompt = `Chapters in scope: ${data.chapterTitles.join(", ") || "(unspecified)"}
Section hint: ${data.sectionHint ?? "(none)"}

Existing questions to avoid duplicating:
${data.existingQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n") || "(none yet)"}`;

    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: suggestionsSchema,
        temperature: 0.6,
      },
    });

    let res: Response;
    try {
      res = await fetchGeminiWithRetry(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`,
        body,
      );
    } catch (e) {
      console.error("suggest gemini fetch failed", e);
      return { ok: false as const, error: "AI is busy. Please try again." };
    }
    if (!res.ok) {
      return { ok: false as const, error: `AI error (${res.status}).` };
    }
    const json = (await res.json()) as any;
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return { ok: false as const, error: "AI returned no content." };
    try {
      const parsed = JSON.parse(text) as {
        suggestions: Array<{
          question: string;
          marks: number;
          options?: string[];
          model_answer: string;
          why_suggested: string;
        }>;
      };
      return { ok: true as const, suggestions: parsed.suggestions ?? [] };
    } catch {
      return { ok: false as const, error: "AI returned malformed suggestions." };
    }
  });
