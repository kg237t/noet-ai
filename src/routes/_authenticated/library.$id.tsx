import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, BookOpenCheck, AlertCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthButton } from "@/components/AuthButton";
import { StudyView } from "@/components/StudyView";
import { getNote } from "@/lib/library.functions";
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
        )}
      </main>
    </div>
  );
}
