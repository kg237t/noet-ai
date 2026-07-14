import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, Check, Sparkles, Timer, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  getDailyQuiz,
  submitDailyQuiz,
  setMyClass,
} from "@/lib/gamification.functions";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import { MathText } from "@/components/MathText";

type QuizState = Awaited<ReturnType<typeof getDailyQuiz>>;
type SubmitResult = Awaited<ReturnType<typeof submitDailyQuiz>>;

const CLASSES: Array<"9" | "10" | "11" | "12"> = ["9", "10", "11", "12"];

export function DailyQuizCard({ onAfterSubmit }: { onAfterSubmit?: () => void }) {
  const { user } = useAuth();
  const fetchQuiz = useServerFn(getDailyQuiz);
  const submit = useServerFn(submitDailyQuiz);
  const saveClass = useServerFn(setMyClass);
  const [state, setState] = useState<QuizState | null>(null);
  const [selectedClass, setSelectedClass] = useState<"9" | "10" | "11" | "12" | null>(null);
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [result, setResult] = useState<Extract<SubmitResult, { ok: true }> | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    const load = () => {
      fetchQuiz({}).then((r) => {
        setState(r);
        if (r.ok) setSelectedClass(r.classLevel as "9" | "10" | "11" | "12");
      }).catch(() => {});
    };
    load();
    const onUpdate = () => {
      setState(null);
      load();
    };
    window.addEventListener("profile:updated", onUpdate);
    return () => window.removeEventListener("profile:updated", onUpdate);
  }, [user?.id]);

  const switchClass = async (cls: "9" | "10" | "11" | "12") => {
    setSelectedClass(cls);
    setState(null);
    await saveClass({ data: { classLevel: cls } }).catch(() => {});
    const r = await fetchQuiz({ data: { classLevel: cls } });
    setState(r);
  };

  if (!user) return null;
  if (!state) return <div className="h-[180px] animate-pulse rounded-3xl bg-card/60" />;
  if (!state.ok) {
    return (
      <div className="rounded-3xl border bg-card p-5">
        <p className="text-sm text-muted-foreground">{state.error}</p>
      </div>
    );
  }

  const quiz = state.quiz;
  const done = !!state.attempt;
  const handleStart = () => {
    setIdx(0);
    setAnswers([]);
    setResult(null);
    setStartedAt(Date.now());
    setOpen(true);
  };
  const handleAnswer = async (chosen: number) => {
    const next = [...answers, chosen];
    setAnswers(next);
    if (idx + 1 < quiz.questions.length) {
      setIdx(idx + 1);
    } else {
      setSubmitting(true);
      const timeSeconds = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const res = await submit({ data: { quizId: quiz.id, answers: next, timeSeconds } });
      setSubmitting(false);
      if (!res.ok) {
        toast.error(res.error);
        setOpen(false);
        return;
      }
      setResult(res);
      res.unlocked.forEach((u) => {
        toast.success(`${u.emoji} Achievement unlocked: ${u.name}`);
      });
      fetchQuiz({ data: { classLevel: selectedClass ?? undefined } })
        .then(setState)
        .catch(() => {});
      onAfterSubmit?.();
    }
  };

  return (
    <>
      <div className="float-up relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-accent/20 to-primary/10 p-5">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
              <CalendarDays className="h-3.5 w-3.5" /> Daily Quiz
              {done && <span className="rounded-full bg-success/20 px-2 py-0.5 text-success-foreground/90">Done</span>}
              <div className="ml-auto flex items-center gap-1 rounded-full bg-background/40 p-0.5">
                {CLASSES.map((c) => {
                  const active = (selectedClass ?? state.classLevel) === c;
                  return (
                    <button
                      key={c}
                      onClick={() => !active && switchClass(c)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                        active
                          ? "bg-gradient-to-r from-primary to-accent text-primary-foreground shadow"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      C{c}
                    </button>
                  );
                })}
              </div>
            </div>
            <h3 className="mt-1 font-display text-xl font-bold leading-tight">
              <MathText>{quiz.chapter}</MathText>
            </h3>
            <p className="text-xs text-muted-foreground">
              Class {quiz.classLevel} · {quiz.subject} · 5 questions · same quiz for all of Class {quiz.classLevel} today
            </p>
            {done && state.attempt && (
              <p className="mt-2 text-sm">
                You scored <span className="font-bold text-primary">{state.attempt.score}/{state.attempt.total}</span> in {state.attempt.time_seconds}s · earned{" "}
                <span className="font-bold text-accent">+{state.attempt.xp_earned} XP</span>
              </p>
            )}
          </div>
          <Button
            size="lg"
            onClick={handleStart}
            disabled={done}
            className="shrink-0 rounded-2xl bg-gradient-to-r from-primary to-accent shadow-[var(--shadow-glow)] hover:opacity-95"
          >
            {done ? (
              <>
                <Check className="mr-1.5 h-4 w-4" /> Played today
              </>
            ) : (
              <>
                <Zap className="mr-1.5 h-4 w-4" /> Play now
              </>
            )}
          </Button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-display flex items-center gap-2">
              {result ? (
                <>
                  <Sparkles className="h-5 w-5 text-accent" /> Results
                </>
              ) : (
                <>
                  <Timer className="h-5 w-5 text-primary" /> Question {idx + 1} / {quiz.questions.length}
                </>
              )}
            </DialogTitle>
          </DialogHeader>
          {!result && (
            <div className="space-y-4">
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div className="xp-bar h-full transition-all" style={{ width: `${((idx) / quiz.questions.length) * 100}%` }} />
              </div>
              <MathText
                as="p"
                className="text-base font-medium leading-snug"
              >
                {quiz.questions[idx].question}
              </MathText>
              <div className="grid gap-2">
                {quiz.questions[idx].options.map((opt, i) => (
                  <button
                    key={i}
                    onClick={() => handleAnswer(i)}
                    disabled={submitting}
                    className="group flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-left text-sm font-medium hover:border-primary hover:bg-primary/10 disabled:opacity-50"
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold group-hover:bg-primary group-hover:text-primary-foreground">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <MathText className="min-w-0 flex-1">{opt}</MathText>
                  </button>
                ))}
              </div>
            </div>
          )}
          {result && (
            <div className="space-y-3 text-sm">
              <div className="rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 p-5 text-center">
                <p className="font-display text-4xl font-bold">
                  {result.score} / {result.total}
                </p>
                <p className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">
                  +{result.xpEarned} XP earned · {result.streak}d streak · Level {result.level}
                </p>
              </div>
              <div className="max-h-64 space-y-2 overflow-y-auto">
                {result.reveal.map((q, i) => {
                  const mine = answers[i];
                  const ok = mine === q.correct_index;
                  return (
                    <div key={i} className="rounded-xl border bg-card p-3">
                      <p className="text-xs font-semibold text-muted-foreground">Q{i + 1}</p>
                      <MathText as="p" className="text-sm">{q.question}</MathText>
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                        {ok ? (
                          <Check className="h-3.5 w-3.5 text-success" />
                        ) : (
                          <X className="h-3.5 w-3.5 text-destructive" />
                        )}
                        <span className={ok ? "text-success" : "text-destructive"}>
                          {ok ? "Correct" : (
                            <>
                              You: <MathText>{q.options[mine]}</MathText>
                            </>
                          )}
                        </span>
                        {!ok && (
                          <span className="text-muted-foreground">
                            · Answer: <MathText>{q.options[q.correct_index]}</MathText>
                          </span>
                        )}
                      </div>
                      <MathText as="p" className="mt-1 text-xs text-muted-foreground">
                        {q.explanation}
                      </MathText>
                    </div>
                  );
                })}
              </div>
              <Button onClick={() => setOpen(false)} className="w-full rounded-2xl">
                Close
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
