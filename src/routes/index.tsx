import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Sparkles, ListChecks, GraduationCap, BookMarked, FileText, PenLine, Zap, ChevronDown, ChevronUp } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toaster } from "@/components/ui/sonner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthButton } from "@/components/AuthButton";
import { FileDropzone } from "@/components/FileDropzone";
import { StudyView } from "@/components/StudyView";
import { ChapterPicker } from "@/components/ChapterPicker";
import { MobileNav } from "@/components/MobileNav";
import { QuotaBadge } from "@/components/QuotaBadge";
import { Logo } from "@/components/Logo";
import { GamificationStrip } from "@/components/GamificationStrip";
import { DailyQuizCard } from "@/components/DailyQuizCard";
import { Leaderboard } from "@/components/Leaderboard";
import { extractPdfText } from "@/lib/pdf";
import { generateStudyNotes } from "@/lib/notes.functions";
import { amIAdmin } from "@/lib/admin.functions";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import { sha256 } from "@/lib/hash";
import type { StudyNotes } from "@/lib/types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Noetrix — AI Study Notes from NCERT PDFs" },
      {
        name: "description",
        content:
          "Noetrix turns any NCERT chapter into simple notes, key points, practice questions, board-likely questions and a revision summary.",
      },
      { property: "og:title", content: "Noetrix — AI Study Notes from NCERT PDFs" },
      {
        property: "og:description",
        content:
          "AI study notes for CBSE / NCERT students. Notes, MCQs, board-predictor questions and summaries from any chapter.",
      },
    ],
  }),
  component: Index,
});

const SUBJECTS = [
  "Science",
  "Physics",
  "Chemistry",
  "Biology",
  "Mathematics",
  "Social Science",
  "History",
  "Geography",
  "Civics",
  "Economics",
  "English",
  "Hindi",
  "Sanskrit",
  "Computer Science",
];

type Phase = "idle" | "extracting" | "generating";

function Index() {
  const [classLevel, setClassLevel] = useState("10");
  const [subject, setSubject] = useState("Science");
  const [language, setLanguage] = useState<"English" | "Hindi" | "Auto">("Auto");
  const [depth, setDepth] = useState<"concise" | "standard" | "deep">("standard");
  const [phase, setPhase] = useState<Phase>("idle");
  const [phaseMsg, setPhaseMsg] = useState<string>("");
  const [notes, setNotes] = useState<StudyNotes | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [text, setText] = useState<string>("");
  const [contentHash, setContentHash] = useState<string>("");
  const [source, setSource] = useState<"upload" | "ncert">("upload");
  const { user } = useAuth();
  const checkAdmin = useServerFn(amIAdmin);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    checkAdmin({})
      .then((r) => setIsAdmin(r.isAdmin))
      .catch(() => setIsAdmin(false));
  }, [user?.id]);

  const processFile = async (
    file: File,
    overrides?: {
      classLevel?: string;
      subject?: string;
      title?: string;
      source?: "upload" | "ncert";
    },
  ) => {
    if (!user) {
      toast.error("Login required", { description: "Without login, no one can generate notes." });
      return;
    }
    const cls = overrides?.classLevel ?? classLevel;
    const subj = overrides?.subject ?? subject;
    const src = overrides?.source ?? "upload";
    setNotes(null);
    setFileName(overrides?.title ?? file.name);
    setSource(src);
    if (overrides?.classLevel) setClassLevel(overrides.classLevel);
    if (overrides?.subject) setSubject(overrides.subject);
    try {
      setPhase("extracting");
      setPhaseMsg("Reading PDF…");
      const {
        text: extracted,
        pages,
        isLikelyScanned,
      } = await extractPdfText(file, ({ page, total }) => {
        setPhaseMsg(`Reading page ${page} of ${total}…`);
      });

      if (isLikelyScanned || extracted.length < 200) {
        setPhase("idle");
        toast.error("This looks like a scanned PDF", {
          description: "Noetrix supports digital (text-based) PDFs only.",
        });
        return;
      }

      setPhase("generating");
      setPhaseMsg(`Generating notes from ${pages} page${pages > 1 ? "s" : ""}…`);
      const hash = await sha256(`${cls}|${subj}|${language}|${depth}|${extracted.slice(0, 25_000)}`);
      const res = await generateStudyNotes({
        data: {
          text: extracted,
          classLevel: cls,
          subject: subj,
          language,
          contentHash: hash,
          chapterTitle: overrides?.title ?? file.name,
          depth,
        },
      });
      if (!res.ok) {
        toast.error("Could not generate notes", { description: res.error });
        setPhase("idle");
        return;
      }
      setText(extracted);
      setContentHash(hash);
      setNotes(res.notes);
      setPhase("idle");
      toast.success(res.cached ? "Loaded from cache ⚡" : "Your study pack is ready!");
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong", {
        description: err instanceof Error ? err.message : "Please try again.",
      });
      setPhase("idle");
    }
  };

  const reset = () => {
    setNotes(null);
    setFileName("");
    setText("");
    setContentHash("");
    setPhase("idle");
  };

  return (
    <div className="min-h-screen bg-[var(--gradient-soft)] dark:bg-background">
      <Toaster richColors position="top-center" />

      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/70 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <a href="/" className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[var(--shadow-glow)]">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <p className="font-display text-lg font-semibold tracking-tight">Noetrix</p>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
                NCERT · AI Study Companion
              </p>
            </div>
          </a>
          <div className="flex items-center gap-2">
            <QuotaBadge />
            <Link
              to="/papers"
              className="hidden sm:inline-flex text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-muted"
            >
              Papers
            </Link>
            <Link
              to="/library"
              className="hidden sm:inline-flex text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-muted"
            >
              Library
            </Link>
            <Link
              to="/selftest"
              className="hidden sm:inline-flex text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-muted"
            >
              Self-tests
            </Link>
            <Link
              to="/classes"
              className="hidden sm:inline-flex text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-muted"
            >
              Classes
            </Link>
            <Link
              to="/partners"
              className="hidden sm:inline-flex text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-muted"
            >
              Partners
            </Link>
            <Link
              to="/upgrade"
              className="hidden sm:inline-flex text-sm font-medium px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20"
            >
              Premium
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex text-sm font-medium px-3 py-1.5 rounded-lg hover:bg-muted"
              >
                Admin
              </Link>
            )}
            <ThemeToggle />
            <AuthButton />
            <MobileNav isAdmin={isAdmin} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {!notes && (
          <section className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" /> AI for CBSE / NCERT students
            </span>
            <h1 className="mt-5 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Turn any NCERT chapter into{" "}
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                exam-ready notes
              </span>
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">
              Pick an NCERT chapter or upload your own PDF. Get notes, MCQs, and the most likely
              board exam questions for Class 10 & 12.
            </p>
          </section>
        )}

        {!notes && (
          <section className="mx-auto mt-10 max-w-3xl space-y-5">
            {!user && (
              <Alert className="rounded-2xl bg-card shadow-[var(--shadow-soft)]">
                <Sparkles className="h-4 w-4" />
                <AlertTitle>Login required</AlertTitle>
                <AlertDescription>
                  Without login, no one can generate notes. Sign in first to use the NCERT chapter
                  generator or PDF upload.
                </AlertDescription>
              </Alert>
            )}
            <ChapterPicker
              disabled={phase !== "idle" || !user}
              depth={depth}
              onDepthChange={setDepth}
              onChapter={({ file, classLevel: c, subject: s, title }) =>
                processFile(file, { classLevel: c, subject: s, title, source: "ncert" })
              }
            />


            <div className="relative">
              <div className="absolute inset-x-0 top-1/2 h-px bg-border" />
              <div className="relative mx-auto w-fit bg-background px-3 text-xs uppercase tracking-wide text-muted-foreground">
                or upload your own PDF
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 rounded-3xl border bg-card p-5 shadow-[var(--shadow-soft)] sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="cls" className="text-xs font-medium uppercase tracking-wide">
                  Class
                </Label>
                <Select value={classLevel} onValueChange={setClassLevel}>
                  <SelectTrigger id="cls" className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["6", "7", "8", "9", "10", "11", "12"].map((c) => (
                      <SelectItem key={c} value={c}>
                        Class {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sub" className="text-xs font-medium uppercase tracking-wide">
                  Subject
                </Label>
                <Select value={subject} onValueChange={setSubject}>
                  <SelectTrigger id="sub" className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUBJECTS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lang" className="text-xs font-medium uppercase tracking-wide">
                  Language
                </Label>
                <Select
                  value={language}
                  onValueChange={(v) => setLanguage(v as "English" | "Hindi" | "Auto")}
                >
                  <SelectTrigger id="lang" className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Auto">Auto-detect</SelectItem>
                    <SelectItem value="English">English</SelectItem>
                    <SelectItem value="Hindi">हिन्दी (Hindi)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="depth" className="text-xs font-medium uppercase tracking-wide">
                  Depth
                </Label>
                <Select value={depth} onValueChange={(v) => setDepth(v as "concise" | "standard" | "deep")}>
                  <SelectTrigger id="depth" className="rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="concise">Concise (1× quota)</SelectItem>
                    <SelectItem value="standard">Standard (1× quota)</SelectItem>
                    <SelectItem value="deep">Deep dive (2× quota)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <FileDropzone
              onFile={(f) => processFile(f, { source: "upload" })}
              disabled={phase !== "idle" || !user}
              status={{ phase, message: phaseMsg }}
            />

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  icon: Sparkles,
                  title: "Simple explanations",
                  desc: "Beginner-friendly, tuned to your class level.",
                },
                {
                  icon: ListChecks,
                  title: "Practice that sticks",
                  desc: "MCQs, short and long Qs across difficulty tiers.",
                },
                {
                  icon: GraduationCap,
                  title: "Board predictor",
                  desc: "Class 10 & 12 — top exam-likely Qs with model answers.",
                },
              ].map((f) => (
                <div
                  key={f.title}
                  className="rounded-2xl border bg-card/60 p-4 shadow-[var(--shadow-soft)]"
                >
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary/10 text-primary">
                    <f.icon className="h-4.5 w-4.5" />
                  </div>
                  <p className="mt-3 font-display font-semibold">{f.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {notes && (
          <StudyView
            notes={notes}
            meta={{ classLevel, subject, fileName }}
            onReset={reset}
            text={text}
            contentHash={contentHash}
            source={source}
          />
        )}
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-10 text-center text-xs text-muted-foreground sm:px-6">
        Built for CBSE / NCERT students · Class 6–12 · Notes are AI-generated, please verify
        critical facts.
      </footer>

      {phase !== "idle" && !notes && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4">
          <div className="pointer-events-auto flex items-center gap-3 rounded-full border bg-card/95 px-4 py-2.5 shadow-[var(--shadow-glow)] backdrop-blur">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
            </span>
            <span className="text-sm font-medium">{phaseMsg || "Working…"}</span>
          </div>
        </div>
      )}
    </div>
  );
}
