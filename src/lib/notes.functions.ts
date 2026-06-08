import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { consumeQuota } from "@/lib/user.server";
import type { StudyNotes } from "@/lib/types";
import type { Json } from "@/integrations/supabase/types";

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
};

type ExamQuestion = {
  marks: number;
  pattern: string;
  difficulty: string;
  probability: string;
  question: string;
  model_answer: string;
  tips: string;
};
type Flashcard = { front: string; back: string; hint?: string };
type ExamQuestionResult = { questions: ExamQuestion[] };
type FlashcardResult = { cards: Flashcard[] };
type ChatResult = { answer: string; follow_up?: string[] };

const InputSchema = z.object({
  text: z.string().min(50).max(120_000),
  classLevel: z.string().min(1).max(10),
  subject: z.string().min(1).max(60),
  language: z.enum(["English", "Hindi", "Auto"]),
  contentHash: z.string().min(8).max(128),
  chapterTitle: z.string().min(1).max(200).optional(),
  depth: z.enum(["concise", "standard", "deep"]).default("standard"),
});

const ExamInputSchema = z.object({
  text: z.string().min(50).max(120_000),
  classLevel: z.enum(["10", "12"]),
  subject: z.string().min(1).max(60),
  contentHash: z.string().min(8).max(128),
});

const FlashInputSchema = z.object({
  text: z.string().min(50).max(120_000),
  classLevel: z.string().min(1).max(10),
  subject: z.string().min(1).max(60),
  contentHash: z.string().min(8).max(128),
});

const ChatInputSchema = z.object({
  notes: z.unknown(),
  question: z.string().min(2).max(800),
  classLevel: z.string().min(1).max(10),
  subject: z.string().min(1).max(60),
  chapterText: z.string().max(40_000).optional(),
});

const SectionInputSchema = z.object({
  text: z.string().min(50).max(120_000),
  classLevel: z.string().min(1).max(10),
  subject: z.string().min(1).max(60),
  contentHash: z.string().min(8).max(128),
});

const keyPointsSchema = {
  type: "OBJECT",
  properties: {
    key_points: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["key_points"],
};

const summarySchema = {
  type: "OBJECT",
  properties: {
    summary_md: { type: "STRING" },
    formulas_definitions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { term: { type: "STRING" }, meaning: { type: "STRING" } },
        required: ["term", "meaning"],
      },
    },
  },
  required: ["summary_md"],
};

const flashcardsSchema = {
  type: "OBJECT",
  properties: {
    cards: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          front: { type: "STRING" },
          back: { type: "STRING" },
          hint: { type: "STRING" },
        },
        required: ["front", "back"],
      },
    },
  },
  required: ["cards"],
};

const chatAnswerSchema = {
  type: "OBJECT",
  properties: {
    answer: { type: "STRING" },
    follow_up: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["answer"],
};

const studyNotesSchema = {
  type: "OBJECT",
  properties: {
    title: { type: "STRING" },
    simple_explanation: { type: "STRING" },
    detailed_notes_md: { type: "STRING" },
    concept_breakdown: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          concept: { type: "STRING" },
          steps: { type: "ARRAY", items: { type: "STRING" } },
        },
        required: ["concept", "steps"],
      },
    },
    practice_questions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          type: { type: "STRING", enum: ["MCQ", "Short", "Long"] },
          difficulty: { type: "STRING", enum: ["Easy", "Medium", "Hard"] },
          question: { type: "STRING" },
          options: { type: "ARRAY", items: { type: "STRING" } },
          answer: { type: "STRING" },
          explanation: { type: "STRING" },
        },
        required: ["type", "difficulty", "question", "answer", "explanation"],
      },
    },
    important_questions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          question: { type: "STRING" },
          why_important: { type: "STRING" },
          model_answer: { type: "STRING" },
        },
        required: ["question", "why_important", "model_answer"],
      },
    },
    keywords: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: [
    "title",
    "simple_explanation",
    "detailed_notes_md",
    "concept_breakdown",
    "practice_questions",
    "important_questions",
    "keywords",
  ],
};

const examQuestionsSchema = {
  type: "OBJECT",
  properties: {
    questions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          marks: { type: "INTEGER" },
          pattern: { type: "STRING" }, // e.g. "VSA 1-mark", "Case Study 4-mark", "LA 5-mark"
          difficulty: { type: "STRING", enum: ["Easy", "Medium", "Hard"] },
          probability: { type: "STRING", enum: ["Very High", "High", "Medium"] },
          question: { type: "STRING" },
          model_answer: { type: "STRING" },
          tips: { type: "STRING" },
        },
        required: [
          "marks",
          "pattern",
          "difficulty",
          "probability",
          "question",
          "model_answer",
          "tips",
        ],
      },
    },
  },
  required: ["questions"],
};

async function callGemini<T>(systemPrompt: string, userPrompt: string, schema: unknown) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { ok: false as const, error: "AI is not configured. Please contact support." };
  }

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: schema,
      temperature: 0.4,
    },
  });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`;

  const delays = [0, 800, 2400];
  let res: Response | null = null;
  let lastErr: unknown = null;
  for (let i = 0; i < delays.length; i++) {
    if (delays[i]) await new Promise((r) => setTimeout(r, delays[i]));
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 40_000);
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: ctrl.signal,
      });
      clearTimeout(t);
      if (r.ok) {
        res = r;
        break;
      }
      if (r.status >= 500 || r.status === 429) {
        lastErr = new Error(`upstream ${r.status}`);
        continue;
      }
      res = r; // 4xx, don't retry
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!res) {
    console.error("Gemini fetch failed after retries:", lastErr);
    return { ok: false as const, error: "AI is busy right now. Please try again in a moment." };
  }

  if (res.status === 429) {
    return {
      ok: false as const,
      error: "AI rate limit reached. Please wait a moment and try again.",
    };
  }
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    console.error("Gemini error", res.status, t.slice(0, 500));
    return { ok: false as const, error: `AI error (${res.status}). Please try again.` };
  }

  const json = (await res.json()) as GeminiResponse;
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    console.error("Empty Gemini response", JSON.stringify(json).slice(0, 500));
    return { ok: false as const, error: "AI returned an empty response. Please try again." };
  }
  try {
    return { ok: true as const, data: JSON.parse(text) as T };
  } catch {
    return { ok: false as const, error: "AI returned malformed JSON. Please try again." };
  }
}

export const generateStudyNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { userId, claims } = context;
    const email = typeof claims.email === "string" ? claims.email : null;
    // 1a. Exact cache hit by content hash (cheapest)
    const { data: cached } = await supabaseAdmin
      .from("cached_notes")
      .select("notes")
      .eq("content_hash", data.contentHash)
      .eq("kind", "study_notes")
      .maybeSingle();

    if (cached?.notes) {
      return { ok: true as const, notes: cached.notes as StudyNotes, cached: true };
    }

    // 1b. Reuse by (class, subject, chapter title) — saves Gemini calls when a
    // different upload / re-fetched PDF resolves to the same NCERT chapter.
    const title = (data.chapterTitle ?? "").trim();
    if (title) {
      const { data: titleHit } = await supabaseAdmin
        .from("cached_notes")
        .select("notes")
        .eq("kind", "study_notes")
        .eq("class_level", data.classLevel)
        .eq("subject", data.subject)
        .ilike("chapter_title", title)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (titleHit?.notes) {
        // Mirror it under the new content_hash so the next exact lookup is free.
        await supabaseAdmin
          .from("cached_notes")
          .upsert({
            content_hash: data.contentHash,
            kind: "study_notes",
            notes: titleHit.notes as unknown as Json,
            class_level: data.classLevel,
            subject: data.subject,
            chapter_title: title,
          })
          .then(
            () => null,
            (e) => console.error("title cache mirror failed:", e),
          );
        return { ok: true as const, notes: titleHit.notes as StudyNotes, cached: true };
      }
    }

    // Quota check — only for fresh generations. Concise = 1, Standard = 1, Deep = 2.
    const isDeep = data.depth === "deep";
    const isConcise = data.depth === "concise";
    const q = await consumeQuota(userId, email, "notes", isDeep ? 2 : 1);
    if (!q.ok) return { ok: false as const, error: q.message };

    const langInstruction =
      data.language === "Hindi"
        ? "Write all output in simple Hindi (Devanagari)."
        : data.language === "Auto"
          ? "Detect the source language and respond in the same language (English or Hindi)."
          : "Write all output in simple English.";

    const depthInstruction = isDeep
      ? `DEPTH: DEEP MODE. Produce comprehensive, exhaustive notes. detailed_notes_md must be long and thorough with multiple <h2>/<h3> sections, worked examples, common mistakes, exam tips and real-world links. Provide 6 MCQs, 4 Short, 3 Long practice questions and 6-8 important_questions with detailed model answers.`
      : isConcise
        ? `DEPTH: CONCISE MODE. Produce short, scannable revision notes. detailed_notes_md must be brief — only the core ideas as tight bullets under 2-3 <h2> sections, no long prose, no real-world detours. Provide 3 MCQs, 2 Short, 1 Long practice question and 3 important_questions with concise model answers.`
        : `DEPTH: STANDARD. Provide 4 MCQs, 3 Short, 2 Long practice questions across Easy/Medium/Hard difficulties. Provide 4-5 important_questions.`;

    const systemPrompt = `You are an expert NCERT teacher creating study notes for a Class ${data.classLevel} ${data.subject} student.
Tone: extremely simple, friendly, like teaching a beginner. Avoid jargon unless explained. Adjust depth to Class ${data.classLevel}.
${langInstruction}
detailed_notes_md must use simple HTML-ish markup: <h2>, <h3>, <p>, <ul><li>, <strong>, <mark>. No <html>, <body> or code fences. Wrap important keywords in <mark> tags.
${depthInstruction} Do NOT generate key_points or summary — those are produced on demand separately.`;

    const trimmed = data.text.slice(0, isDeep ? 40_000 : isConcise ? 12_000 : 20_000);
    const result = await callGemini<StudyNotes>(
      systemPrompt,
      `Chapter text:\n"""\n${trimmed}\n"""\n\nReturn complete study notes.`,
      studyNotesSchema,
    );
    if (!result.ok) return result;

    // Pad missing on-demand sections so the UI shape is stable.
    const finalNotes: StudyNotes = {
      ...(result.data as StudyNotes),
      key_points: (result.data as StudyNotes).key_points ?? [],
      summary_md: (result.data as StudyNotes).summary_md ?? "",
      formulas_definitions: (result.data as StudyNotes).formulas_definitions ?? [],
    };

    // 2. Cache write (best-effort, ignore failures)
    await supabaseAdmin
      .from("cached_notes")
      .upsert({
        content_hash: data.contentHash,
        kind: "study_notes",
        notes: finalNotes as unknown as Json,
        class_level: data.classLevel,
        subject: data.subject,
        chapter_title: title || null,
      })
      .select()
      .maybeSingle()
      .then(
        () => null,
        (e) => console.error("cache write failed:", e),
      );

    return { ok: true as const, notes: finalNotes, cached: false };
  });

export const generateKeyPoints = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SectionInputSchema.parse(input))
  .handler(async ({ data }) => {
    const cacheKey = `${data.contentHash}:key`;
    const { data: cached } = await supabaseAdmin
      .from("cached_notes")
      .select("notes")
      .eq("content_hash", cacheKey)
      .eq("kind", "key_points")
      .maybeSingle();
    if (cached?.notes) {
      return {
        ok: true as const,
        keyPoints: (cached.notes as { key_points?: string[] }).key_points ?? [],
        cached: true,
      };
    }

    const systemPrompt = `You are an expert NCERT teacher for Class ${data.classLevel} ${data.subject}.
Produce 8-12 crisp revision key points from the chapter text. Each point: 1 short sentence (max 22 words), exam-relevant, plain text only.`;
    const trimmed = data.text.slice(0, 15_000);
    const result = await callGemini<{ key_points: string[] }>(
      systemPrompt,
      `Chapter text:\n"""\n${trimmed}\n"""\n\nReturn key_points only.`,
      keyPointsSchema,
    );
    if (!result.ok) return result;

    await supabaseAdmin
      .from("cached_notes")
      .upsert({
        content_hash: cacheKey,
        kind: "key_points",
        notes: result.data as unknown as Json,
      })
      .then(
        () => null,
        (e) => console.error("key_points cache write failed:", e),
      );

    return { ok: true as const, keyPoints: result.data.key_points ?? [], cached: false };
  });

export const generateSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SectionInputSchema.parse(input))
  .handler(async ({ data }) => {
    const cacheKey = `${data.contentHash}:summary`;
    const { data: cached } = await supabaseAdmin
      .from("cached_notes")
      .select("notes")
      .eq("content_hash", cacheKey)
      .eq("kind", "summary")
      .maybeSingle();
    if (cached?.notes) {
      const c = cached.notes as { summary_md?: string; formulas_definitions?: { term: string; meaning: string }[] };
      return {
        ok: true as const,
        summary: c.summary_md ?? "",
        formulas: c.formulas_definitions ?? [],
        cached: true,
      };
    }

    const systemPrompt = `You are an expert NCERT teacher for Class ${data.classLevel} ${data.subject}.
Produce a quick revision summary of the chapter as HTML-ish markup (<h3>, <p>, <ul><li>, <strong>, <mark>). 200-350 words. Also list 6-12 formulas / definitions (term + meaning).`;
    const trimmed = data.text.slice(0, 15_000);
    const result = await callGemini<{
      summary_md: string;
      formulas_definitions?: { term: string; meaning: string }[];
    }>(
      systemPrompt,
      `Chapter text:\n"""\n${trimmed}\n"""\n\nReturn summary_md and formulas_definitions.`,
      summarySchema,
    );
    if (!result.ok) return result;

    await supabaseAdmin
      .from("cached_notes")
      .upsert({
        content_hash: cacheKey,
        kind: "summary",
        notes: result.data as unknown as Json,
      })
      .then(
        () => null,
        (e) => console.error("summary cache write failed:", e),
      );

    return {
      ok: true as const,
      summary: result.data.summary_md ?? "",
      formulas: result.data.formulas_definitions ?? [],
      cached: false,
    };
  });

export const generateExamQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ExamInputSchema.parse(input))
  .handler(async ({ data }) => {
    const cacheKey = `${data.contentHash}:exam:${data.classLevel}`;

    const { data: cached } = await supabaseAdmin
      .from("cached_notes")
      .select("notes")
      .eq("content_hash", cacheKey)
      .eq("kind", "exam_questions")
      .maybeSingle();
    if (cached?.notes) {
      return {
        ok: true as const,
        questions: (cached.notes as unknown as ExamQuestionResult).questions,
        cached: true,
      };
    }

    const systemPrompt = `You are a CBSE Class ${data.classLevel} ${data.subject} board examiner. Generate the 8-10 most likely board exam questions for the given chapter.

Rules:
- Mimic the exact style, marking scheme and difficulty distribution of recent CBSE Class ${data.classLevel} board papers (last 5 years) and CBSE sample papers.
- Use a mix of question patterns actually seen in board papers: VSA 1-mark, SA-I 2-mark, SA-II 3-mark, Case-Study 4-mark (with 3 sub-questions inside the question text), LA 5-mark.
- For each question give: marks (integer), pattern (e.g. "VSA 1-mark", "Case Study 4-mark", "LA 5-mark"), difficulty, probability of appearing in this year's board exam (Very High / High / Medium), the question itself, a complete model answer that would score full marks, and a short tip on how to attempt it.
- Model answers must be exam-ready, in proper CBSE format (steps for derivations, diagrams described in words, point-wise for theory).
- Respond in clear English.`;

    const trimmed = data.text.slice(0, 25_000);
    const result = await callGemini<ExamQuestionResult>(
      systemPrompt,
      `Chapter text:\n"""\n${trimmed}\n"""\n\nReturn the 8-10 most-likely board exam questions.`,
      examQuestionsSchema,
    );
    if (!result.ok) return result;

    await supabaseAdmin
      .from("cached_notes")
      .upsert({
        content_hash: cacheKey,
        kind: "exam_questions",
        notes: result.data as unknown as Json,
      })
      .select()
      .maybeSingle()
      .then(
        () => null,
        (e) => console.error("cache write failed:", e),
      );

    return { ok: true as const, questions: result.data.questions, cached: false };
  });

export const generateFlashcards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => FlashInputSchema.parse(input))
  .handler(async ({ data }) => {
    const cacheKey = `${data.contentHash}:flash`;

    const { data: cached } = await supabaseAdmin
      .from("cached_notes")
      .select("notes")
      .eq("content_hash", cacheKey)
      .eq("kind", "flashcards")
      .maybeSingle();
    if (cached?.notes) {
      return {
        ok: true as const,
        cards: (cached.notes as unknown as FlashcardResult).cards,
        cached: true,
      };
    }

    const systemPrompt = `You are an expert NCERT teacher for Class ${data.classLevel} ${data.subject}.
Create 12-18 study flashcards from the chapter text below.
Rules:
- front: a crisp question, term, or prompt (max 120 chars).
- back: the complete answer / definition / explanation (1-3 sentences, exam-accurate).
- hint (optional, short): a gentle nudge for recall.
- Cover key concepts, definitions, formulas, dates, and high-yield exam facts.
- Mix: ~50% definitions, ~30% concept questions, ~20% formulas / numerical facts.
- Plain text only — no markdown.`;

    const trimmed = data.text.slice(0, 20_000);
    const result = await callGemini<FlashcardResult>(
      systemPrompt,
      `Chapter text:\n"""\n${trimmed}\n"""\n\nReturn 12-18 flashcards as strict JSON.`,
      flashcardsSchema,
    );
    if (!result.ok) return result;

    await supabaseAdmin
      .from("cached_notes")
      .upsert({ content_hash: cacheKey, kind: "flashcards", notes: result.data as unknown as Json })
      .select()
      .maybeSingle()
      .then(
        () => null,
        (e) => console.error("flash cache write failed:", e),
      );

    return { ok: true as const, cards: result.data.cards, cached: false };
  });

export const askChapterQuestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ChatInputSchema.parse(input))
  .handler(async ({ data }) => {
    const systemPrompt = `You are a helpful Class ${data.classLevel} ${data.subject} NCERT tutor.
Answer only from the provided chapter notes / chapter text. If the answer is not available, say that it is not covered in this chapter.
Use simple student-friendly language, include examples when useful, and keep the answer concise unless the student asks for detail.`;

    const result = await callGemini<ChatResult>(
      systemPrompt,
      `Study notes JSON:\n${JSON.stringify(data.notes).slice(0, 30_000)}\n\nChapter text excerpt:\n${(data.chapterText ?? "").slice(0, 12_000)}\n\nStudent question: ${data.question}`,
      chatAnswerSchema,
    );
    if (!result.ok) return result;
    return {
      ok: true as const,
      answer: result.data.answer ?? "I couldn't answer that from this chapter.",
      followUp: result.data.follow_up ?? [],
    };
  });
