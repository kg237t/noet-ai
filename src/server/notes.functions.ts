import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { StudyNotes } from "@/lib/types";

const InputSchema = z.object({
  text: z.string().min(50).max(120_000),
  classLevel: z.string().min(1).max(10),
  subject: z.string().min(1).max(60),
  language: z.enum(["English", "Hindi", "Auto"]),
});

const studyNotesTool = {
  type: "function",
  function: {
    name: "return_study_notes",
    description: "Return structured NCERT-style study notes for the given chapter text.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        simple_explanation: {
          type: "string",
          description: "Beginner friendly explanation, very simple language, ~250-400 words.",
        },
        detailed_notes_md: {
          type: "string",
          description:
            "Detailed notes using simple HTML-ish markup: <h2>, <h3>, <p>, <ul><li>, <strong>, <mark> for important keywords. No <html> or <body>. No code fences.",
        },
        key_points: {
          type: "array",
          items: { type: "string" },
          description: "10-18 crisp revision bullet points.",
        },
        concept_breakdown: {
          type: "array",
          items: {
            type: "object",
            properties: {
              concept: { type: "string" },
              steps: { type: "array", items: { type: "string" } },
            },
            required: ["concept", "steps"],
            additionalProperties: false,
          },
        },
        practice_questions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              type: { type: "string", enum: ["MCQ", "Short", "Long"] },
              difficulty: { type: "string", enum: ["Easy", "Medium", "Hard"] },
              question: { type: "string" },
              options: { type: "array", items: { type: "string" } },
              answer: { type: "string" },
              explanation: { type: "string" },
            },
            required: ["type", "difficulty", "question", "answer", "explanation"],
            additionalProperties: false,
          },
          description: "Mix of 6 MCQs, 5 Short, 3 Long across Easy/Medium/Hard.",
        },
        important_questions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              question: { type: "string" },
              why_important: { type: "string" },
              model_answer: { type: "string" },
            },
            required: ["question", "why_important", "model_answer"],
            additionalProperties: false,
          },
          description: "5-8 high-probability exam questions.",
        },
        summary_md: {
          type: "string",
          description: "1-2 page revision summary in same simple HTML-ish markup.",
        },
        formulas_definitions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              term: { type: "string" },
              meaning: { type: "string" },
            },
            required: ["term", "meaning"],
            additionalProperties: false,
          },
        },
        keywords: {
          type: "array",
          items: { type: "string" },
          description: "Important keywords from the chapter.",
        },
      },
      required: [
        "title",
        "simple_explanation",
        "detailed_notes_md",
        "key_points",
        "concept_breakdown",
        "practice_questions",
        "important_questions",
        "summary_md",
        "formulas_definitions",
        "keywords",
      ],
      additionalProperties: false,
    },
  },
};

export const generateStudyNotes = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) {
      return { ok: false as const, error: "AI is not configured. Please contact support." };
    }

    const langInstruction =
      data.language === "Hindi"
        ? "Write all output in simple Hindi (Devanagari)."
        : data.language === "Auto"
          ? "Detect the source language and respond in the same language (English or Hindi)."
          : "Write all output in simple English.";

    const systemPrompt = `You are an expert NCERT teacher creating study notes for a Class ${data.classLevel} ${data.subject} student.
Tone: extremely simple, friendly, like teaching a beginner. Avoid jargon unless explained. Adjust depth to Class ${data.classLevel}.
${langInstruction}
Use <mark> tags around the most important keywords inside detailed_notes_md and summary_md.
Always call the return_study_notes tool with all required fields. Never reply with plain text.`;

    // Cap input aggressively for speed. ~25k chars ≈ ~6k tokens, plenty for one chapter.
    const trimmed = data.text.slice(0, 25_000);
    const userPrompt = `Chapter text:\n"""\n${trimmed}\n"""\n\nReturn complete study notes via the tool.`;

    let res: Response;
    try {
      res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          // Flash-Lite is the fastest Gemini for structured tool output.
          model: "google/gemini-2.5-flash-lite",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          tools: [studyNotesTool],
          tool_choice: { type: "function", function: { name: "return_study_notes" } },
        }),
      });
    } catch (e) {
      console.error("AI gateway fetch failed:", e);
      return { ok: false as const, error: "Could not reach the AI service. Please try again." };
    }

    if (res.status === 429) {
      return { ok: false as const, error: "Too many requests right now. Please wait a moment and try again." };
    }
    if (res.status === 402) {
      return {
        ok: false as const,
        error: "AI usage limit reached. Please add credits to your Lovable workspace.",
      };
    }
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.error("AI gateway error", res.status, t);
      return { ok: false as const, error: "AI generation failed. Please try again." };
    }

    const json = (await res.json()) as any;
    const toolCall = json?.choices?.[0]?.message?.tool_calls?.[0];
    const argsStr = toolCall?.function?.arguments;
    if (!argsStr) {
      console.error("Missing tool call in AI response", JSON.stringify(json).slice(0, 800));
      return { ok: false as const, error: "AI returned an unexpected response. Please try again." };
    }
    let parsed: StudyNotes;
    try {
      parsed = JSON.parse(argsStr) as StudyNotes;
    } catch {
      return { ok: false as const, error: "AI returned malformed data. Please try again." };
    }
    return { ok: true as const, notes: parsed };
  });
