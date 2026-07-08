import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callGeminiJSON } from "@/lib/gemini.server";
import { NCERT_LIBRARY } from "@/data/ncert";

// XP & level math
const xpForLevel = (level: number) => Math.round(50 * Math.pow(level, 1.6));
const levelForXp = (xp: number) => {
  let lvl = 1;
  let need = xpForLevel(lvl);
  while (xp >= need) {
    xp -= need;
    lvl++;
    need = xpForLevel(lvl);
  }
  return { level: lvl, intoLevel: xp, nextLevelXp: need };
};

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
function daysBetween(a: string, b: string) {
  const da = new Date(a + "T00:00:00Z").getTime();
  const db = new Date(b + "T00:00:00Z").getTime();
  return Math.round((db - da) / 86_400_000);
}

const QUIZ_CLASSES = ["9", "10", "11", "12"];

// Deterministic per-day, per-class chapter pick from the real NCERT manifest.
function pickDailyTopicForClass(dateStr: string, classLevel: string) {
  const cls = NCERT_LIBRARY.find((c) => c.classLevel === classLevel);
  if (!cls) return null;
  // Gather all (subject, chapter) tuples across every stream for this class.
  const pool: { subject: string; chapter: string }[] = [];
  for (const stream of cls.streams) {
    for (const sub of stream.subjects) {
      for (const ch of sub.chapters) {
        pool.push({ subject: sub.subject, chapter: ch.title });
      }
    }
  }
  if (!pool.length) return null;
  const seed = [...(dateStr + classLevel)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const pick = pool[Math.abs(seed) % pool.length];
  return { classLevel, subject: pick.subject, chapter: pick.chapter };
}

type QuizQ = {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
};

const QuizSchema = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          correct_index: { type: "integer" },
          explanation: { type: "string" },
        },
        required: ["question", "options", "correct_index", "explanation"],
      },
    },
  },
  required: ["questions"],
};

async function generateQuizQuestions(
  classLevel: string,
  subject: string,
  chapter: string,
): Promise<QuizQ[] | null> {
  const sys = `You are an Indian NCERT teacher writing a fun daily quiz for Class ${classLevel} ${subject}, chapter "${chapter}".
Make exactly 5 clean, factual multiple-choice questions from the NCERT chapter content.
Rules:
- 4 options each, exactly one correct, correct_index between 0 and 3.
- Write ALL mathematical, physics, or chemical expressions using LaTeX inside $...$ (inline) or $$...$$ (display). NEVER emit bare \\frac, \\sqrt, ^, _, \\alpha or subscripts outside dollar delimiters — e.g. write "$H_2SO_4$" not "H2SO4", "$\\frac{1}{2}mv^2$" not "1/2 mv^2".
- Options and questions must be PLAIN TEXT + LaTeX only. Do NOT include HTML tags like <strong>, <b>, <em>, <p>, or entities like &amp;. If you want emphasis, just use plain words.
- Keep each option short (under 90 chars) and each question under 200 chars.
- Explanation: one clear line (max 220 chars) again using LaTeX for any math.
- Do not use tricky wording — this is a daily fun quiz, not a trap.`;
  const user = `Generate the quiz now as strict JSON matching the schema.`;
  const res = await callGeminiJSON<{ questions: QuizQ[] }>({
    systemPrompt: sys,
    userPrompt: user,
    schema: QuizSchema,
    temperature: 0.6,
  });
  if (!res.ok) {
    console.error("daily quiz gen failed", res.error);
    return null;
  }
  const qs = (res.data.questions ?? []).slice(0, 5);
  if (qs.length !== 5) return null;
  return qs;
}

// Pick a class for a signed-in user. Fallback ladder: their stored profile.class_level → 10.
function normalizeClass(v: unknown): string {
  const s = typeof v === "string" ? v.trim() : "";
  return QUIZ_CLASSES.includes(s) ? s : "10";
}

// ============== Activity / Stats ==============

export const pingActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: prof } = await supabase
      .from("profiles")
      .select("xp, level, streak_days, longest_streak, last_active_date, avatar_emoji, full_name")
      .eq("user_id", userId)
      .maybeSingle();
    if (!prof) return { ok: false as const };

    const today = todayISO();
    let streak = prof.streak_days ?? 0;
    let longest = prof.longest_streak ?? 0;
    let bumped = false;

    if (prof.last_active_date !== today) {
      const diff = prof.last_active_date ? daysBetween(prof.last_active_date, today) : 999;
      if (diff === 1) streak += 1;
      else if (diff > 1) streak = 1;
      else streak = Math.max(streak, 1);
      longest = Math.max(longest, streak);
      bumped = true;
      await supabase
        .from("profiles")
        .update({ streak_days: streak, longest_streak: longest, last_active_date: today })
        .eq("user_id", userId);
    }

    return {
      ok: true as const,
      bumped,
      streak,
      longest,
      xp: prof.xp ?? 0,
      avatar_emoji: prof.avatar_emoji ?? "🦊",
      full_name: prof.full_name ?? "",
    };
  });

export const getMyStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [{ data: prof }, { count: achCount }, { count: notesCount }] = await Promise.all([
      supabase
        .from("profiles")
        .select("xp, streak_days, longest_streak, last_active_date, avatar_emoji, full_name")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase.from("user_achievements").select("id", { count: "exact", head: true }).eq("user_id", userId),
      supabase.from("saved_notes").select("id", { count: "exact", head: true }).eq("user_id", userId),
    ]);
    const xp = prof?.xp ?? 0;
    const lvl = levelForXp(xp);
    return {
      xp,
      level: lvl.level,
      intoLevel: lvl.intoLevel,
      nextLevelXp: lvl.nextLevelXp,
      streak: prof?.streak_days ?? 0,
      longestStreak: prof?.longest_streak ?? 0,
      avatar: prof?.avatar_emoji ?? "🦊",
      fullName: prof?.full_name ?? "",
      achievements: achCount ?? 0,
      notesCount: notesCount ?? 0,
      dailyGoalXp: 50,
    };
  });

// ============== Daily Quiz ==============

const DailyQuizInput = z
  .object({ classLevel: z.string().min(1).max(3).optional() })
  .default({});

export const getDailyQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => DailyQuizInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const today = todayISO();

    // Determine which class-quiz the user should play today.
    let cls = normalizeClass(data.classLevel);
    if (!data.classLevel) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("class_level")
        .eq("user_id", userId)
        .maybeSingle();
      if (prof?.class_level) cls = normalizeClass(prof.class_level);
    }

    // Existing quiz for (today, class)?
    const { data: existing } = await supabase
      .from("daily_quizzes")
      .select("*")
      .eq("quiz_date", today)
      .eq("class_level", cls)
      .maybeSingle();

    let quiz = existing;
    if (!quiz) {
      const topic = pickDailyTopicForClass(today, cls);
      if (!topic) {
        return { ok: false as const, error: "No chapters available for that class yet." };
      }
      const qs = await generateQuizQuestions(topic.classLevel, topic.subject, topic.chapter);
      if (!qs) {
        return { ok: false as const, error: "Today's quiz is still being prepared. Try again in a moment." };
      }
      const { data: inserted, error: insErr } = await supabase
        .from("daily_quizzes")
        .insert({
          quiz_date: today,
          class_level: topic.classLevel,
          subject: topic.subject,
          chapter_title: topic.chapter,
          questions: qs,
        })
        .select()
        .single();
      if (insErr) {
        // race: someone else inserted, re-fetch
        const { data: again } = await supabase
          .from("daily_quizzes")
          .select("*")
          .eq("quiz_date", today)
          .eq("class_level", cls)
          .maybeSingle();
        quiz = again;
      } else {
        quiz = inserted;
      }
    }
    if (!quiz) return { ok: false as const, error: "Could not load today's quiz." };

    // Has the user attempted?
    const { data: attempt } = await supabase
      .from("daily_quiz_attempts")
      .select("score, total, time_seconds, xp_earned, created_at")
      .eq("user_id", userId)
      .eq("quiz_id", quiz.id)
      .maybeSingle();

    const rawQs = quiz.questions as QuizQ[];
    const safeQs = attempt
      ? rawQs
      : rawQs.map((q) => ({ question: q.question, options: q.options }));

    return {
      ok: true as const,
      classLevel: cls,
      quiz: {
        id: quiz.id,
        date: quiz.quiz_date,
        classLevel: quiz.class_level,
        subject: quiz.subject,
        chapter: quiz.chapter_title,
        questions: safeQs,
      },
      attempt,
    };
  });

const SetClassInput = z.object({ classLevel: z.enum(["9", "10", "11", "12"]) });

export const setMyClass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SetClassInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await supabase.from("profiles").update({ class_level: data.classLevel }).eq("user_id", userId);
    return { ok: true as const, classLevel: data.classLevel };
  });


const SubmitInput = z.object({
  quizId: z.string().uuid(),
  answers: z.array(z.number().int().min(0).max(10)).length(5),
  timeSeconds: z.number().int().min(1).max(60 * 30),
});

export const submitDailyQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => SubmitInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: quiz } = await supabase
      .from("daily_quizzes")
      .select("id, questions")
      .eq("id", data.quizId)
      .maybeSingle();
    if (!quiz) return { ok: false as const, error: "Quiz not found." };

    const qs = quiz.questions as QuizQ[];
    let score = 0;
    qs.forEach((q, i) => {
      if (q.correct_index === data.answers[i]) score++;
    });
    const total = qs.length;
    // XP: 10 per correct + speed bonus
    const base = score * 10;
    const speedBonus = score === total ? Math.max(0, 30 - Math.floor(data.timeSeconds / 6)) : 0;
    const xpEarned = base + speedBonus;

    // Insert attempt (unique on user_id+quiz_id)
    const { error: attErr } = await supabase.from("daily_quiz_attempts").insert({
      user_id: userId,
      quiz_id: data.quizId,
      score,
      total,
      time_seconds: data.timeSeconds,
      xp_earned: xpEarned,
      answers: data.answers,
    });
    if (attErr) {
      return { ok: false as const, error: "You've already taken today's quiz." };
    }

    // Award XP & update streak
    const today = todayISO();
    const { data: prof } = await supabase
      .from("profiles")
      .select("xp, streak_days, longest_streak, last_active_date")
      .eq("user_id", userId)
      .maybeSingle();

    let streak = prof?.streak_days ?? 0;
    let longest = prof?.longest_streak ?? 0;
    if (prof?.last_active_date !== today) {
      const diff = prof?.last_active_date ? daysBetween(prof.last_active_date, today) : 999;
      streak = diff === 1 ? streak + 1 : 1;
      longest = Math.max(longest, streak);
    }
    const newXp = (prof?.xp ?? 0) + xpEarned;
    const lvl = levelForXp(newXp);
    await supabase
      .from("profiles")
      .update({
        xp: newXp,
        level: lvl.level,
        streak_days: streak,
        longest_streak: longest,
        last_active_date: today,
      })
      .eq("user_id", userId);

    await supabase.from("xp_events").insert({
      user_id: userId,
      kind: "daily_quiz",
      amount: xpEarned,
      meta: { score, total, time_seconds: data.timeSeconds },
    });

    // Unlock achievements
    const codes: string[] = [];
    if (newXp > 0) codes.push("first_steps");
    if (streak >= 3) codes.push("streak_3");
    if (streak >= 7) codes.push("streak_7");
    if (streak >= 30) codes.push("streak_30");
    if (score === total) codes.push("quiz_perfect");
    if (lvl.level >= 5) codes.push("level_5");
    if (lvl.level >= 10) codes.push("level_10");

    let unlocked: { code: string; name: string; emoji: string }[] = [];
    if (codes.length) {
      const { data: cat } = await supabase
        .from("achievements")
        .select("id, code, name, emoji")
        .in("code", codes);
      const { data: have } = await supabase
        .from("user_achievements")
        .select("achievement_id")
        .eq("user_id", userId);
      const haveSet = new Set((have ?? []).map((r) => r.achievement_id));
      const newOnes = (cat ?? []).filter((a) => !haveSet.has(a.id));
      if (newOnes.length) {
        await supabase
          .from("user_achievements")
          .insert(newOnes.map((a) => ({ user_id: userId, achievement_id: a.id })));
        unlocked = newOnes.map((a) => ({ code: a.code, name: a.name, emoji: a.emoji }));
      }
    }

    // Reveal correct answers in response
    const reveal = qs.map((q) => ({
      question: q.question,
      options: q.options,
      correct_index: q.correct_index,
      explanation: q.explanation,
    }));

    return {
      ok: true as const,
      score,
      total,
      xpEarned,
      streak,
      level: lvl.level,
      newXp,
      unlocked,
      reveal,
    };
  });

// ============== Leaderboard ==============

const LeaderboardInput = z
  .object({ classLevel: z.string().min(1).max(3).optional() })
  .default({});

export const getLeaderboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => LeaderboardInput.parse(input ?? {}))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const today = todayISO();

    let cls = normalizeClass(data.classLevel);
    if (!data.classLevel) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("class_level")
        .eq("user_id", userId)
        .maybeSingle();
      if (prof?.class_level) cls = normalizeClass(prof.class_level);
    }

    // Today's class-specific daily quiz
    const { data: todayQuiz } = await supabase
      .from("daily_quizzes")
      .select("id, chapter_title, subject, class_level")
      .eq("quiz_date", today)
      .eq("class_level", cls)
      .maybeSingle();

    let daily: Array<{ user_id: string; name: string; avatar: string; score: number; time: number; rank: number; isMe: boolean }> = [];
    if (todayQuiz) {
      const { data: rows } = await supabase
        .from("daily_quiz_attempts")
        .select("user_id, score, total, time_seconds")
        .eq("quiz_id", todayQuiz.id)
        .order("score", { ascending: false })
        .order("time_seconds", { ascending: true })
        .limit(50);
      const ids = (rows ?? []).map((r) => r.user_id);
      const { data: profs } = ids.length
        ? await supabase.from("profiles").select("user_id, full_name, avatar_emoji").in("user_id", ids)
        : { data: [] };
      const profMap = new Map((profs ?? []).map((p) => [p.user_id, p]));
      daily = (rows ?? []).map((r, i) => ({
        user_id: r.user_id,
        name: profMap.get(r.user_id)?.full_name || "Learner",
        avatar: profMap.get(r.user_id)?.avatar_emoji || "🦊",
        score: r.score,
        time: r.time_seconds,
        rank: i + 1,
        isMe: r.user_id === userId,
      }));
    }

    // All-time XP top 10 (global, all classes)
    const { data: topXp } = await supabase
      .from("profiles")
      .select("user_id, full_name, avatar_emoji, xp, streak_days")
      .order("xp", { ascending: false })
      .limit(10);

    const allTime = (topXp ?? []).map((p, i) => ({
      user_id: p.user_id,
      name: p.full_name || "Learner",
      avatar: p.avatar_emoji || "🦊",
      xp: p.xp ?? 0,
      streak: p.streak_days ?? 0,
      rank: i + 1,
      isMe: p.user_id === userId,
    }));

    return {
      classLevel: cls,
      quizChapter: todayQuiz?.chapter_title ?? null,
      quizSubject: todayQuiz?.subject ?? null,
      daily,
      allTime,
    };
  });


// ============== Achievements ==============

export const getMyAchievements = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: all } = await supabase
      .from("achievements")
      .select("id, code, name, description, emoji, xp_reward")
      .order("xp_reward");
    const { data: mine } = await supabase
      .from("user_achievements")
      .select("achievement_id, unlocked_at")
      .eq("user_id", userId);
    const mineMap = new Map((mine ?? []).map((m) => [m.achievement_id, m.unlocked_at]));
    return {
      achievements: (all ?? []).map((a) => ({
        ...a,
        unlocked: mineMap.has(a.id),
        unlocked_at: mineMap.get(a.id) ?? null,
      })),
    };
  });
