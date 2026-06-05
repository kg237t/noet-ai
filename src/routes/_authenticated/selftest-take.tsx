import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { gradeSelfTest } from "@/lib/selftest.functions";

export const Route = createFileRoute("/_authenticated/selftest-take")({
  head: () => ({ meta: [{ title: "Self-test · Noetrix" }] }),
  component: TakeSelfTest,
});

type Q = { number: string; marks: number; question: string; options?: string[]; model_answer: string };
type PaperData = {
  meta: { title: string; max_marks: number; time_minutes: number };
  sections: Array<{ name: string; description: string; questions: Q[] }>;
};
type Pending = { title: string; classLevel: string; subject: string; paper: PaperData };

function TakeSelfTest() {
  const navigate = useNavigate();
  const grade = useServerFn(gradeSelfTest);
  const [pending, setPending] = useState<Pending | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("noetrix.selftest");
      if (raw) setPending(JSON.parse(raw));
    } catch { /* ignore */ }
  }, []);

  const setAns = (n: string, v: string) => setAnswers((p) => ({ ...p, [n]: v }));

  const submit = async () => {
    if (!pending) return;
    const total = pending.paper.sections.reduce((s, sec) => s + sec.questions.length, 0);
    if (Object.values(answers).filter((v) => v && v.trim()).length === 0) {
      toast.error("Answer at least one question first.");
      return;
    }
    setBusy(true);
    try {
      const r = await grade({
        data: {
          title: pending.title,
          classLevel: pending.classLevel,
          subject: pending.subject,
          paper: pending.paper,
          answers,
        },
      });
      if (r.ok) {
        sessionStorage.removeItem("noetrix.selftest");
        toast.success(`Scored ${r.score}/${r.maxScore}`);
        navigate({ to: "/attempt/$id", params: { id: r.id } });
      } else {
        toast.error(r.error);
      }
    } catch (e) {
      console.error(e);
      toast.error("Something went wrong while grading.");
    } finally {
      setBusy(false);
      void total;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b">
        <div className="mx-auto max-w-3xl flex items-center justify-between px-4 py-3">
          <Link to="/selftest" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Self-tests
          </Link>
          {pending && (
            <Button size="sm" onClick={submit} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />}
              {busy ? "AI reviewing…" : "Submit for AI review"}
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        {!pending && (
          <div className="rounded-2xl border bg-card p-6 text-center space-y-3">
            <p className="text-sm text-muted-foreground">
              No test is loaded. Generate a paper, then choose <strong>Take as self-test</strong>.
            </p>
            <Button asChild><Link to="/papers">Go to Question Papers</Link></Button>
          </div>
        )}

        {pending && (
          <>
            <div className="text-center border-b pb-4">
              <h1 className="font-display text-2xl font-bold">{pending.paper.meta.title}</h1>
              <div className="mt-2 flex justify-center gap-6 text-sm text-muted-foreground">
                <span>Time: {pending.paper.meta.time_minutes} min</span>
                <span>Max Marks: {pending.paper.meta.max_marks}</span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Answer in your own words. The AI teacher will grade and review your answers.
              </p>
            </div>

            {pending.paper.sections.map((sec) => (
              <section key={sec.name} className="space-y-4">
                <h2 className="font-display text-lg font-semibold border-b pb-1">{sec.name}</h2>
                {sec.questions.map((q) => (
                  <div key={q.number} className="rounded-xl border bg-card p-4">
                    <div className="flex justify-between gap-3">
                      <p className="font-medium whitespace-pre-wrap">{q.number}. {q.question}</p>
                      <span className="text-sm font-semibold shrink-0">[{q.marks}]</span>
                    </div>
                    {q.options && q.options.length > 0 ? (
                      <div className="mt-3 space-y-1.5">
                        {q.options.map((o, i) => (
                          <label key={i} className="flex items-center gap-2 text-sm cursor-pointer rounded-md px-2 py-1 hover:bg-muted/50">
                            <input
                              type="radio"
                              name={`q-${q.number}`}
                              checked={answers[q.number] === o}
                              onChange={() => setAns(q.number, o)}
                            />
                            ({String.fromCharCode(97 + i)}) {o}
                          </label>
                        ))}
                      </div>
                    ) : (
                      <Textarea
                        className="mt-3"
                        rows={4}
                        placeholder="Write your answer…"
                        value={answers[q.number] ?? ""}
                        onChange={(e) => setAns(q.number, e.target.value)}
                      />
                    )}
                  </div>
                ))}
              </section>
            ))}

            <Button onClick={submit} disabled={busy} className="w-full">
              {busy ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> AI reviewing…</> : "Submit for AI review"}
            </Button>
          </>
        )}
      </main>
    </div>
  );
}