import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpenCheck, BookMarked, Trash2, ArrowLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthButton } from "@/components/AuthButton";
import { listMyNotes, deleteNote } from "@/lib/library.functions";

export const Route = createFileRoute("/_authenticated/library/")({
  head: () => ({ meta: [{ title: "My Library · Noetrix" }] }),
  component: LibraryPage,
});

type Item = { id: string; title: string; source: string; class_level: string; subject: string; kind?: string; created_at: string };

const KIND_LABEL: Record<string, string> = { study: "Notes", paper: "Paper", doc: "Note" };

function LibraryPage() {
  const [items, setItems] = useState<Item[] | null>(null);

  const load = () => {
    listMyNotes().then((r) => {
      if (r.ok) setItems(r.items as Item[]);
      else toast.error(r.error);
    });
  };
  useEffect(load, []);

  const remove = async (id: string) => {
    const r = await deleteNote({ data: { id } });
    if (r.ok) {
      toast.success("Deleted");
      setItems((prev) => prev?.filter((i) => i.id !== id) ?? null);
    } else toast.error(r.error);
  };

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

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex items-center gap-3">
          <Button asChild variant="ghost" size="sm" className="rounded-full">
            <Link to="/"><ArrowLeft className="h-4 w-4 mr-1" /> Home</Link>
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight flex items-center gap-2">
              <BookMarked className="h-7 w-7 text-primary" /> My Library
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">All your saved notes, papers and personal docs.</p>
          </div>
          <Button asChild className="rounded-full">
            <Link to="/library/new"><Plus className="h-4 w-4 mr-1.5" /> New note</Link>
          </Button>
        </div>

        <div className="mt-8 space-y-3">
          {items === null && <p className="text-sm text-muted-foreground">Loading…</p>}
          {items?.length === 0 && (
            <div className="rounded-3xl border bg-card p-10 text-center shadow-[var(--shadow-soft)]">
              <p className="text-muted-foreground">Nothing here yet. Generate notes from the home page and tap <strong>Save to library</strong>.</p>
              <Button asChild className="mt-4 rounded-full"><Link to="/">Generate notes</Link></Button>
            </div>
          )}
          {items?.map((it) => (
            <div key={it.id} className="flex items-center justify-between rounded-2xl border bg-card p-4 shadow-[var(--shadow-soft)]">
              <Link to="/library/$id" params={{ id: it.id }} className="min-w-0 flex-1">
                <p className="font-display font-semibold truncate">{it.title}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <Badge className="rounded-full text-xs">{KIND_LABEL[it.kind ?? "study"] ?? "Notes"}</Badge>
                  {it.class_level !== "-" && (
                    <Badge variant="secondary" className="rounded-full text-xs">Class {it.class_level}</Badge>
                  )}
                  <Badge variant="secondary" className="rounded-full text-xs">{it.subject}</Badge>
                  <span className="text-xs text-muted-foreground">{new Date(it.created_at).toLocaleDateString()}</span>
                </div>
              </Link>
              <Button variant="ghost" size="icon" onClick={() => remove(it.id)} className="rounded-full text-muted-foreground hover:text-destructive">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
