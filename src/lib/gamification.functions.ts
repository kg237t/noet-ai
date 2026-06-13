import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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

const SUBJECTS_BY_CLASS: Record<string, { subject: string; chapters: string[] }[]> = {
  "6": [
    { subject: "Science", chapters: ["Food: Where Does it Come From?", "Components of Food", "Fibre to Fabric", "Sorting Materials Into Groups", "Separation of Substances", "Changes Around Us"] },
    { subject: "Mathematics", chapters: ["Knowing Our Numbers", "Whole Numbers", "Playing with Numbers", "Integers", "Fractions", "Decimals"] },
  ],
  "7": [
    { subject: "Science", chapters: ["Nutrition in Plants", "Nutrition in Animals", "Heat", "Acids, Bases and Salts", "Physical and Chemical Changes", "Respiration in Organisms"] },
    { subject: "Mathematics", chapters: ["Integers", "Fractions and Decimals", "Data Handling", "Simple Equations", "Lines and Angles", "The Triangle and its Properties"] },
  ],
  "8": [
    { subject: "Science", chapters: ["Crop Production and Management", "Microorganisms", "Force and Pressure", "Friction", "Sound", "Light"] },
    { subject: "Mathematics", chapters: ["Rational Numbers", "Linear Equations", "Squares and Square Roots", "Cubes and Cube Roots", "Mensuration", "Exponents and Powers"] },
  ],
  "9": [
    { subject: "Science", chapters: ["Matter in Our Surroundings", "Atoms and Molecules", "Motion", "Force and Laws of Motion", "Gravitation", "Sound"] },
    { subject: "Mathematics", chapters: ["Number Systems", "Polynomials", "Coordinate Geometry", "Triangles", "Circles", "Statistics"] },
  ],
  "10": [
    { subject: "Science", chapters: ["Chemical Reactions and Equations", "Acids, Bases and Salts", "Light: Reflection and Refraction", "Electricity", "Magnetic Effects of Current", "Life Processes"] },
    { subject: "Mathematics", chapters: ["Real Numbers", "Polynomials", "Pair of Linear Equations", "Quadratic Equations", "Triangles", "Probability"] },
    { subject: "Social Science", chapters: ["The Rise of Nationalism in Europe", "Nationalism in India", "Resources and Development", "Power Sharing", "Federalism", "Development"] },
  ],
  "11": [
    { subject: "Physics", chapters: ["Units and Measurements", "Motion in a Straight Line", "Laws of Motion", "Work, Energy and Power", "Gravitation", "Thermodynamics"] },
    { subject: "Chemistry", chapters: ["Some Basic Concepts of Chemistry", "Structure of Atom", "Chemical Bonding", "Thermodynamics", "Equilibrium", "Hydrocarbons"] },
    { subject: "Biology", chapters: ["The Living World", "Biological Classification", "Plant Kingdom", "Animal Kingdom", "Cell: The Unit of Life", "Photosynthesis"] },
  ],
  "12": [
    { subject: "Physics", chapters: ["Electric Charges and Fields", "Current Electricity", "Magnetism and Matter", "Electromagnetic Induction", "Ray Optics", "Atoms"] },
    { subject: "Chemistry", chapters: ["The Solid State", "Solutions", "Electrochemistry", "Chemical Kinetics", "Coordination Compounds", "Aldehydes and Ketones"] },
    { subject: "Biology", chapters: ["Reproduction in Organisms", "Sexual Reproduction in Flowering Plants", "Human Reproduction", "Principles of Inheritance", "Molecular Basis of Inheritance", "Evolution"] },
  ],
};

function pickDailyTopic(dateStr: string) {
  // deterministic by date
  const seed = [...dateStr].reduce((a, c) => a * 31 + c.charCodeAt(0), 7);
  const classes = Object.keys(SUBJECTS_BY_CLASS);
  const cls = classes[seed % classes.length];
  const subs = SUBJECTS_BY_CLASS[cls];
  const sub = subs[(seed >> 3) % subs.length];
  const chapter = sub.chapters[(seed >> 7) % sub.chapters.length];
  return { classLevel: cls, subject: sub.subject, chapter };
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

async function generateQuizQuestions(classLevel: string, subject: string, chapter: string): Promise<QuizQ[] | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const sys = `You are an Indian NCERT teacher writing a fun daily quiz. Make exactly 5 multiple-choice questions for Class ${classLevel} ${subject} on the chapter "${chapter}". Each question has 4 options, exactly one correct, and a one-line explanation. Avoid trick questions. Keep questions short and clear.`;
  const user = `Generate the quiz now as JSON.`;
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: sys }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: QuizSchema, temperature: 0.6 },
  });
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${apiKey}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body },
    );
    if (!r.ok) return null;
    const json = await r.json();
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    const parsed = JSON.parse(text);
    const qs: QuizQ[] = (parsed.questions ?? []).slice(0, 5);
    if (qs.length !== 5) return null;
    return qs;
  } catch (e) {
    console.error("daily quiz gen failed", e);
    return null;
  }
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

export const getDailyQuiz = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const today = todayISO();

    // Existing?
    const { data: existing } = await supabase
      .from("daily_quizzes")
      .select("*")
      .eq("quiz_date", today)
      .maybeSingle();

    let quiz = existing;
    if (!quiz) {
      const topic = pickDailyTopic(today);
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

    // Strip correct answers from questions if not yet attempted
    const rawQs = quiz.questions as QuizQ[];
    const safeQs = attempt
      ? rawQs
      : rawQs.map((q) => ({
          question: q.question,
          options: q.options,
        }));

    return {
      ok: true as const,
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

export const getLeaderboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const today = todayISO();

    // Daily quiz leaderboard
    const { data: todayQuiz } = await supabase
      .from("daily_quizzes")
      .select("id")
      .eq("quiz_date", today)
      .maybeSingle();

    let daily: Array<{ user_id: string; name: string; avatar: string; score: number; time: number; rank: number; isMe: boolean }> = [];
    if (todayQuiz) {
      const { data: rows } = await supabase
        .from("daily_quiz_attempts")
        .select("user_id, score, total, time_seconds")
        .eq("quiz_id", todayQuiz.id)
        .order("score", { ascending: false })
        .order("time_seconds", { ascending: true })
        .limit(20);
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

    // All-time XP top 10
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

    return { daily, allTime };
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
