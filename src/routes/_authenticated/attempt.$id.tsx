import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Award, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import { getAttempt } from "@/lib/selftest.functions";

export const Route = createFileRoute("/_authenticated/attempt/$id")({
  head: () => ({ meta: [{ title: "Attempt review · Noetrix" }] }),
  component: AttemptReview,
});

type Item = {
  number: string; question: string; marks: number; awarded: number;
  student_answer: string; model_answer: string; feedback: string;
};
type AiFeedback = { overall: string; items: Item[] };
type AttemptRow = {
  title: string; subject: string | null; class_level: string | null;
  score: number | null; max_score: number | null; ai_feedback: AiFeedback | null;
  created_at: string;
};

function AttemptReview() {
  const { id } = Route.useParams();
  const get = useServerFn(getAttempt);
  const [a, setA] = useState<AttemptRow | null>(null);

  useEffect(() => {
    get({ data: { id } }).then((r) => {
      if (r.ok) setA(r.attempt as unknown as AttemptRow);
      else toast.error(r.error);
    });
  }, [id]);

  const pct =
    a?.max_score && a.max_score > 0 ? Math.round(((a.score ?? 0) / a.max_score) * 100) : 0;

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b">
        <div className="mx-auto max-w-3xl flex items-center justify-between px-4 py-3">
          <Link to="/selftest" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Self-tests
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        {!a && <p className="text-sm text-muted-foreground">Loading…</p>}
        {a && (
          <>
            <div className="rounded-2xl border bg-card p-6 text-center">
              <h1 className="font-display text-2xl font-bold">{a.title}</h1>
              <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-4 py-1.5">
                <Award className="h-5 w-5" />
                <span className="font-display text-lg font-semibold">
                  {a.score}/{a.max_score} · {pct}%
                </span>
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-2 text-xs text-muted-foreground">
                {a.subject && <Badge variant="secondary" className="rounded-full">{a.subject}</Badge>}
                {a.class_level && <span>Class {a.class_level}</span>}
              </div>
            </div>

            {a.ai_feedback?.overall && (
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
                <h2 className="font-display font-semibold flex items-center gap-2 mb-2">
                  <MessageSquare className="h-4 w-4 text-primary" /> AI teacher's review
                </h2>
                <p className="text-sm whitespace-pre-wrap">{a.ai_feedback.overall}</p>
              </div>
            )}

            <div className="space-y-3">
              {a.ai_feedback?.items.map((q) => {
                const full = q.awarded >= q.marks;
                const partial = q.awarded > 0 && !full;
                return (
                  <div key={q.number} className="rounded-xl border bg-card p-4">
                    <div className="flex justify-between gap-3">
                      <p className="font-medium whitespace-pre-wrap">{q.number}. {q.question}</p>
                      <Badge
                        className="rounded-full shrink-0"
                        variant={full ? "default" : partial ? "secondary" : "destructive"}
                      >
                        {q.awarded}/{q.marks}
                      </Badge>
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
        )}
      </main>
    </div>
  );
}