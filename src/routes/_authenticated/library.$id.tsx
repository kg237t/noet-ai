import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpenCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthButton } from "@/components/AuthButton";
import { StudyView } from "@/components/StudyView";
import { getNote } from "@/lib/library.functions";
import type { StudyNotes } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/library/$id")({
  head: () => ({ meta: [{ title: "Saved notes · Noetrix" }] }),
  component: NotePage,
});

function NotePage() {
  const { id } = Route.useParams();
  const [note, setNote] = useState<{ notes: StudyNotes; class_level: string; subject: string; title: string } | null>(null);

  useEffect(() => {
    getNote({ data: { id } }).then((r) => {
      if (r.ok) setNote(r.note as any);
      else toast.error(r.error);
    });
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
          <Link to="/library"><ArrowLeft className="h-4 w-4 mr-1" /> Library</Link>
        </Button>
        {!note && <p className="text-sm text-muted-foreground">Loading…</p>}
        {note && (
          <StudyView
            notes={note.notes}
            meta={{ classLevel: note.class_level, subject: note.subject, fileName: note.title }}
            onReset={() => window.history.back()}
          />
        )}
      </main>
    </div>
  );
}
