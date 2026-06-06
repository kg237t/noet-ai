import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Award, Loader2, MessageSquare, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { getTestForTaking, submitTest, getMySubmission } from "@/lib/tests.functions";

export const Route = createFileRoute("/_authenticated/test/$id")({
  head: () => ({ meta: [{ title: "Test · Noetrix" }] }),
  component: TestPage,
});

type Q = { id: string; idx: number; kind: string; prompt: string; options: string[] | null; marks: number };
type Item = { id: string; question: string; marks: number; awarded: number; student_answer: string; model_answer: string; feedback: string };
type Feedback = { overall: string; items: Item[] };

function TestPage() {
  const { id } = Route.useParams();
  const fetchTest = useServerFn(getTestForTaking);
  const submit = useServerFn(submitTest);
  const fetchReview = useServerFn(getMySubmission);

  const [test, setTest] = useState<{ title: string; total_marks: number; duration_minutes: number } | null>(null);
  const [questions, setQuestions] = useState<Q[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ score: number | null; max_score: number | null; ai_feedback: Feedback | null } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchTest({ data: { testId: id } }).then((r) => {
      if (!r.ok) { toast.error(r.error); return; }
      setTest(r.test as any);
      setQuestions(r.questions as Q[]);
      if (r.submission) {
        fetchReview({ data: { testId: id } }).then((rr) => {
          if (rr.ok) setDone(rr.submission as any);
        });
      }
    });
  }, [id]);

  const send = async () => {
    if (Object.values(answers).filter((v) => v && v.trim()).length === 0) {
      toast.error("Answer at least one question first."); return;
    }
    setBusy(true);
    try {
      const r = await submit({ data: { testId: id, answers } });
      if (r.ok) {
        toast.success(`Scored ${r.score}/${r.maxScore}`);
        const rr = await fetchReview({ data: { testId: id } });
        if (rr.ok) setDone(rr.submission as any);
      } else toast.error(r.error);
    } catch (e) { console.error(e); toast.error("Something went wrong while grading."); }
    finally { setBusy(false); }
  };

  const pct = done?.max_score ? Math.round(((done.score ?? 0) / done.max_score) * 100) : 0;

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b">
        <div className="mx-auto max-w-3xl flex items-center justify-between px-4 py-3">
          <Link to="/classes" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Classes
          </Link>
          {test && !done && (
            <Button size="sm" onClick={send} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />}
              {busy ? "AI reviewing…" : "Submit"}
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        {!test && <p className="text-sm text-muted-foreground">Loading…</p>}
        {test && (
          <div className="text-center border-b pb-4">
            <h1 className="font-display text-2xl font-bold">{test.title}</h1>
            <div className="mt-2 flex justify-center gap-6 text-sm text-muted-foreground">
              <span>Time: {test.duration_minutes} min</span>
              <span>Max Marks: {test.total_marks}</span>
            </div>
          </div>
        )}

        {done ? (
          <>
            <div className="rounded-2xl border bg-card p-6 text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-4 py-1.5">
                <Award className="h-5 w-5" />
                <span className="font-display text-lg font-semibold">{done.score}/{done.max_score} · {pct}%</span>
              </div>
            </div>
            {done.ai_feedback?.overall && (
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
                <h2 className="font-display font-semibold flex items-center gap-2 mb-2">
                  <MessageSquare className="h-4 w-4 text-primary" /> AI teacher's review
                </h2>
                <p className="text-sm whitespace-pre-wrap">{done.ai_feedback.overall}</p>
              </div>
            )}
            <div className="space-y-3">
              {done.ai_feedback?.items.map((q, i) => {
                const full = q.awarded >= q.marks;
                const partial = q.awarded > 0 && !full;
                return (
                  <div key={q.id ?? i} className="rounded-xl border bg-card p-4">
                    <div className="flex justify-between gap-3">
                      <p className="font-medium whitespace-pre-wrap">{i + 1}. {q.question}</p>
                      <Badge className="rounded-full shrink-0" variant={full ? "default" : partial ? "secondary" : "destructive"}>{q.awarded}/{q.marks}</Badge>
                    </div>
                    <div className="mt-3 space-y-2 text-sm">
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground">YOUR ANSWER</p>
                        <p className="whitespace-pre-wrap">{q.student_answer || "(no answer)"}</p>
                      </div>
                      {q.feedback && (
                        <div className="rounded-md bg-muted/60 p-2.5">
                          <p className="text-xs font-semibold text-muted-foreground mb-0.5">FEEDBACK</p>
                          <p className="whitespace-pre-wrap">{q.feedback}</p>
                        </div>
                      )}
                      <details className="text-sm">
                        <summary className="cursor-pointer text-primary text-xs font-semibold">Show model answer</summary>
                        <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{q.model_answer}</p>
                      </details>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          test && (
            <>
              {questions.map((q, i) => (
                <div key={q.id} className="rounded-xl border bg-card p-4">
                  <div className="flex justify-between gap-3">
                    <p className="font-medium whitespace-pre-wrap">{i + 1}. {q.prompt}</p>
                    <span className="text-sm font-semibold shrink-0">[{q.marks}]</span>
                  </div>
                  {q.options && q.options.length > 0 ? (
                    <div className="mt-3 space-y-1.5">
                      {q.options.map((o, oi) => (
                        <label key={oi} className="flex items-center gap-2 text-sm cursor-pointer rounded-md px-2 py-1 hover:bg-muted/50">
                          <input type="radio" name={`q-${q.id}`} checked={answers[q.id] === o}
                            onChange={() => setAnswers((p) => ({ ...p, [q.id]: o }))} />
                          ({String.fromCharCode(97 + oi)}) {o}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <Textarea className="mt-3" rows={4} placeholder="Write your answer…"
                      value={answers[q.id] ?? ""} onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))} />
                  )}
                </div>
              ))}
              <Button onClick={send} disabled={busy} className="w-full">
                {busy ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> AI reviewing…</> : "Submit for AI review"}
              </Button>
            </>
          )
        )}
      </main>
    </div>
  );
}