import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, BookOpenCheck, AlertCircle, RefreshCw, Printer, Loader2, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthButton } from "@/components/AuthButton";
import { StudyView } from "@/components/StudyView";
import { RichTextEditor } from "@/components/RichTextEditor";
import { RichHtml } from "@/components/RichHtml";
import { getNote, updateSavedNote } from "@/lib/library.functions";
import type { StudyNotes } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/library/$id")({
  head: () => ({ meta: [{ title: "Saved notes · Noetrix" }] }),
  component: NotePage,
});

type NoteData = {
  notes: StudyNotes;
  class_level: string;
  subject: string;
  title: string;
  exam_questions?: unknown;
  content_hash?: string | null;
  source?: "upload" | "ncert";
  kind?: string;
};

function NotePage() {
  const { id } = Route.useParams();
  const fetchNote = useServerFn(getNote);
  const [note, setNote] = useState<NoteData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetchNote({ data: { id } });
      if (r.ok) {
        setNote(r.note as unknown as NoteData);
      } else {
        setError(r.error || "Could not load these notes.");
      }
    } catch (e) {
      console.error("getNote failed", e);
      setError("Network error. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <div className="min-h-screen bg-[var(--gradient-soft)] dark:bg-background">
      <Toaster richColors position="top-center" />
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/70 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[var(--shadow-glow)]">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <p className="font-display text-lg font-semibold">Noetrix</p>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <AuthButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Button asChild variant="ghost" size="sm" className="rounded-full mb-4">
          <Link to="/library">
            <ArrowLeft className="h-4 w-4 mr-1" /> Library
          </Link>
        </Button>

        {loading && (
          <div className="space-y-4">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-40" />
              <Skeleton className="h-40" />
            </div>
            <Skeleton className="h-64" />
          </div>
        )}

        {!loading && error && (
          <div className="mx-auto max-w-md rounded-2xl border bg-card p-8 text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-destructive/10 text-destructive">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h2 className="mt-3 font-display text-lg font-semibold">Couldn't open these notes</h2>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <Button onClick={load} className="mt-4">
              <RefreshCw className="h-4 w-4 mr-2" /> Retry
            </Button>
          </div>
        )}

        {!loading && !error && note && (
          note.kind === "doc" ? (
            <DocView id={id} title={note.title} initialHtml={(note.notes as unknown as { html?: string })?.html ?? ""} />
          ) : note.kind === "paper" ? (
            <PaperView paper={note.notes as unknown as PaperData} />
          ) : (
          <StudyView
            notes={note.notes}
            meta={{ classLevel: note.class_level, subject: note.subject, fileName: note.title }}
            onReset={() => window.history.back()}
            contentHash={note.content_hash ?? undefined}
            source={note.source ?? "ncert"}
            initialExamQuestions={
              note.exam_questions as Parameters<typeof StudyView>[0]["initialExamQuestions"]
            }
            savedId={id}
          />
          )
        )}
      </main>
    </div>
  );
}

type PaperData = {
  meta: { title: string; max_marks: number; time_minutes: number; general_instructions: string[] };
  sections: Array<{
    name: string;
    description: string;
    questions: Array<{
      number: string;
      marks: number;
      question: string;
      options?: string[];
      model_answer: string;
    }>;
  }>;
};

function PaperView({ paper }: { paper: PaperData }) {
  const [showAnswers, setShowAnswers] = useState(false);
  return (
    <>
      <div className="mb-4 flex justify-end gap-2 print:hidden">
        <Button variant="outline" size="sm" onClick={() => setShowAnswers((s) => !s)}>
          {showAnswers ? "Hide answers" : "Show answers"}
        </Button>
        <Button variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4 mr-1.5" /> Print / PDF
        </Button>
      </div>
      <article className="rounded-2xl border bg-card p-6 sm:p-10 print:border-0 print:p-0">
        <header className="text-center border-b pb-4">
          <h1 className="font-display text-2xl font-bold">{paper.meta.title}</h1>
          <div className="mt-2 flex justify-center gap-6 text-sm text-muted-foreground">
            <span>Time: {paper.meta.time_minutes} min</span>
            <span>Max Marks: {paper.meta.max_marks}</span>
          </div>
        </header>
        <section className="mt-4">
          <h3 className="font-semibold mb-2">General Instructions:</h3>
          <ol className="list-decimal pl-5 space-y-1 text-sm">
            {paper.meta.general_instructions.map((g, i) => <li key={i}>{g}</li>)}
          </ol>
        </section>
        {paper.sections.map((sec) => (
          <section key={sec.name} className="mt-6">
            <h2 className="font-display text-lg font-semibold border-b pb-1">{sec.name}</h2>
            <p className="text-xs text-muted-foreground italic mt-1">{sec.description}</p>
            <ol className="mt-3 space-y-4">
              {sec.questions.map((q) => (
                <li key={q.number} className="flex gap-3">
                  <span className="font-semibold shrink-0">{q.number}.</span>
                  <div className="flex-1">
                    <div className="flex justify-between gap-3">
                      <p className="whitespace-pre-wrap">{q.question}</p>
                      <span className="text-sm font-semibold shrink-0">[{q.marks}]</span>
                    </div>
                    {q.options && q.options.length > 0 && (
                      <ul className="mt-1.5 ml-2 space-y-0.5 text-sm">
                        {q.options.map((o, i) => (
                          <li key={i}>({String.fromCharCode(97 + i)}) {o}</li>
                        ))}
                      </ul>
                    )}
                    {showAnswers && (
                      <div className="mt-2 rounded-md bg-primary/5 border border-primary/20 p-3 text-sm">
                        <p className="text-xs font-semibold text-primary mb-1">MODEL ANSWER</p>
                        <p className="whitespace-pre-wrap">{q.model_answer}</p>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </article>
    </>
  );
}

function DocView({ id, title, initialHtml }: { id: string; title: string; initialHtml: string }) {
  const update = useServerFn(updateSavedNote);
  const [docTitle, setDocTitle] = useState(title);
  const [html, setHtml] = useState(initialHtml);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);

  // Debounced autosave whenever the title or body changes.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!docTitle.trim()) return;
    if (timer.current) clearTimeout(timer.current);
    setStatus("saving");
    timer.current = setTimeout(async () => {
      try {
        const r = await update({ data: { id, title: docTitle.trim(), notes: { html } } });
        setStatus(r.ok ? "saved" : "idle");
        if (!r.ok) toast.error(r.error);
      } catch (e) {
        console.error(e);
        setStatus("idle");
        toast.error("Could not autosave. Check your connection.");
      }
    }, 1000);
    return () => { if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docTitle, html]);

  return (
    <div>
      <div className="mb-3 flex items-center justify-end gap-1.5 text-xs text-muted-foreground">
        {status === "saving" && (<><Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving…</>)}
        {status === "saved" && (<><Check className="h-3.5 w-3.5 text-primary" /> Saved</>)}
        {status === "idle" && <span>Autosave on · just start typing</span>}
      </div>
      <Input
        value={docTitle}
        onChange={(e) => setDocTitle(e.target.value)}
        placeholder="Untitled note"
        className="mb-4 h-auto border-0 bg-transparent px-1 font-display text-3xl font-semibold shadow-none focus-visible:ring-0"
      />
      <RichTextEditor value={html} onChange={setHtml} placeholder="Start writing…" />
    </div>
  );
}
