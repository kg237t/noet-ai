import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, BookOpenCheck, Save, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthButton } from "@/components/AuthButton";
import { RichTextEditor } from "@/components/RichTextEditor";
import { createDoc } from "@/lib/library.functions";

export const Route = createFileRoute("/_authenticated/library/new")({
  head: () => ({ meta: [{ title: "New note · Noetrix" }] }),
  component: NewNotePage,
});

function NewNotePage() {
  const navigate = useNavigate();
  const create = useServerFn(createDoc);
  const [title, setTitle] = useState("");
  const [html, setHtml] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!title.trim()) {
      toast.error("Give your note a title first.");
      return;
    }
    setSaving(true);
    try {
      const r = await create({ data: { title: title.trim(), html } });
      if (r.ok) {
        toast.success("Note created");
        navigate({ to: "/library/$id", params: { id: r.id } });
      } else {
        toast.error(r.error);
      }
    } catch (e) {
      console.error(e);
      toast.error("Could not save. Please retry.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--gradient-soft)] dark:bg-background">
      <Toaster richColors position="top-center" />
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/70 backdrop-blur-lg">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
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
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-4 flex items-center justify-between">
          <Button asChild variant="ghost" size="sm" className="rounded-full">
            <Link to="/library">
              <ArrowLeft className="h-4 w-4 mr-1" /> Library
            </Link>
          </Button>
          <Button onClick={save} disabled={saving} className="rounded-full">
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Save note
          </Button>
        </div>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Untitled note"
          className="mb-4 h-auto border-0 bg-transparent px-1 font-display text-3xl font-semibold shadow-none focus-visible:ring-0"
        />
        <RichTextEditor value={html} onChange={setHtml} placeholder="Start writing your note…" />
      </main>
    </div>
  );
}