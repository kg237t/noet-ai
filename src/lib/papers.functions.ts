import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHash } from "crypto";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { consumeQuota } from "./user.functions";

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

export const generateQuestionPaper = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const { userId, claims } = context;
    const email = (claims as any)?.email ?? null;

    // Quota
    const q = await consumeQuota(userId, email, "papers");
    if (!q.ok) return { ok: false as const, error: q.message };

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
    const { data: cached } = await supabaseAdmin
      .from("cached_notes")
      .select("notes")
      .eq("content_hash", cacheKey)
      .eq("kind", "question_paper")
      .maybeSingle();
    if (cached?.notes) {
      return { ok: true as const, paper: cached.notes as any, cached: true };
    }

    const isBoard =
      data.paperType === "board" && (data.classLevel === "10" || data.classLevel === "12");

    const systemPrompt = `You are a senior CBSE Class ${data.classLevel} ${data.subject} paper-setter.
Produce a complete question paper modelled exactly on the CBSE Class ${data.classLevel} board paper format used in recent years and the latest CBSE sample paper${isBoard ? " for the current academic session" : ""}.

Hard rules:
- max_marks: ${data.classLevel === "10" ? "80" : data.classLevel === "12" ? "70" : "40"}.
- time_minutes: 180 for Class 10/12 board paper; 90 otherwise.
- Use five sections labelled "Section A" (VSA / MCQ 1-mark), "Section B" (SA-I 2-mark), "Section C" (SA-II 3-mark), "Section D" (LA 5-mark), "Section E" (Case-study 4-mark).
- Each section's description must specify the count and marks.
- Question numbers must be globally sequential (1, 2, 3, ..., not restart per section).
- For MCQs include 4 options.
- For case-study questions, embed 3 sub-questions inside the question text.
- ${isBoard ? "Mirror previous CBSE board exam patterns from the last 5 years — weight high-frequency topics heavily and follow the exact marking scheme used by CBSE." : "Use a balanced practice paper distribution."}
- Cover ALL the supplied chapters proportionally.
- Provide a complete board-ready model answer for every question (step-by-step for numericals, point-wise for theory).
- general_instructions: include 6-8 standard CBSE instruction lines.

Output STRICT JSON matching the provided schema. No markdown, no commentary.`;

    const userPrompt = `Chapters to cover:\n\n${data.chapterTexts
      .map((c, i) => `### Chapter ${i + 1}: ${c.title}\n${c.text.slice(0, 8000)}`)
      .join("\n\n---\n\n")}`;

    let res: Response;
    try {
      res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: paperSchema,
              temperature: 0.5,
            },
          }),
        },
      );
    } catch (e) {
      console.error("gemini fetch failed", e);
      return { ok: false as const, error: "Could not reach the AI. Please try again." };
    }
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.error("gemini error", res.status, t.slice(0, 500));
      return { ok: false as const, error: `AI error (${res.status}). Please try again.` };
    }
    const json = (await res.json()) as any;
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return { ok: false as const, error: "AI returned no content. Try again." };
    let paper: any;
    try {
      paper = JSON.parse(text);
    } catch {
      return { ok: false as const, error: "AI returned malformed paper. Try again." };
    }

    // Cache (best effort)
    await supabaseAdmin
      .from("cached_notes")
      .upsert({ content_hash: cacheKey, kind: "question_paper", notes: paper })
      .then(() => null, (e) => console.error("paper cache failed", e));

    return { ok: true as const, paper, cached: false };
  });
