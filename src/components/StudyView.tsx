import {
  BookOpen,
  Sparkles,
  ListChecks,
  GraduationCap,
  ScrollText,
  Download,
  RefreshCw,
  Save,
  Target,
  Loader2,
  Layers,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  MessageCircle,
  Send,
  Edit3,
  Check,
  X,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { StudyNotes } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NotesHtml } from "./NotesHtml";
import { InlineRich } from "./InlineRich";
import { PracticeList } from "./PracticeList";
import { downloadNotesPdf } from "@/lib/exportPdf";
import {
  askChapterQuestion,
  generateExamQuestions,
  generateFlashcards,
  generateKeyPoints,
  generateSummary,
} from "@/lib/notes.functions";
import { saveNote, updateExamQuestions, updateSavedNote } from "@/lib/library.functions";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

type ExamQ = {
  marks: number;
  pattern: string;
  difficulty: string;
  probability: string;
  question: string;
  model_answer: string;
  tips: string;
};

type Flashcard = { front: string; back: string; hint?: string };

function notesToPlainText(n: StudyNotes) {
  return [
    n.title,
    n.simple_explanation,
    n.detailed_notes_md,
    n.key_points?.join("\n"),
    n.concept_breakdown?.map((c) => `${c.concept}\n${c.steps.join("\n")}`).join("\n"),
    n.summary_md,
  ]
    .filter(Boolean)
    .join("\n")
    .replace(/<[^>]+>/g, " ");
}

type Props = {
  notes: StudyNotes;
  meta: { classLevel: string; subject: string; fileName: string };
  onReset: () => void;
  // Optional context for Save + Exam predictor
  text?: string;
  contentHash?: string;
  source?: "upload" | "ncert";
  initialExamQuestions?: ExamQ[];
  savedId?: string;
};

export function StudyView({
  notes,
  meta,
  onReset,
  text,
  contentHash,
  source = "upload",
  initialExamQuestions,
  savedId,
}: Props) {
  const { user } = useAuth();
  const genExamQuestions = useServerFn(generateExamQuestions);
  const genFlashcards = useServerFn(generateFlashcards);
  const genKeyPoints = useServerFn(generateKeyPoints);
  const genSummary = useServerFn(generateSummary);
  const askChapter = useServerFn(askChapterQuestion);
  const [currentNotes, setCurrentNotes] = useState(notes);
  const [currentTitle, setCurrentTitle] = useState(meta.fileName || notes.title);
  const [savedNoteId, setSavedNoteId] = useState<string | undefined>(savedId);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(meta.fileName || notes.title);
  const [editSimple, setEditSimple] = useState(notes.simple_explanation);
  const [editDetailed, setEditDetailed] = useState(notes.detailed_notes_md);
  const [editSummary, setEditSummary] = useState(notes.summary_md);
  const [editKeys, setEditKeys] = useState(notes.key_points.join("\n"));
  const [examQs, setExamQs] = useState<ExamQ[] | null>(initialExamQuestions ?? null);
  const [examLoading, setExamLoading] = useState(false);
  const [flashcards, setFlashcards] = useState<Flashcard[] | null>(null);
  const [flashLoading, setFlashLoading] = useState(false);
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashFlipped, setFlashFlipped] = useState(false);
  const [chatQuestion, setChatQuestion] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<
    { role: "user" | "assistant"; content: string }[]
  >([]);
  const [keyLoading, setKeyLoading] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);

  const chapterText = text || notesToPlainText(currentNotes);
  const stableHash = contentHash || savedNoteId;
  const canPredict =
    (meta.classLevel === "10" || meta.classLevel === "12") &&
    chapterText.length > 50 &&
    !!stableHash;
  const canFlash = chapterText.length > 50 && !!stableHash;

  const save = async () => {
    if (!user) {
      toast.error("Please sign in to save notes.");
      return;
    }
    setSaving(true);
    const r = await saveNote({
      data: {
        title: currentTitle || currentNotes.title,
        source,
        classLevel: meta.classLevel,
        subject: meta.subject,
        contentHash: contentHash ?? null,
        notes: currentNotes,
        examQuestions: examQs ?? null,
      },
    });
    setSaving(false);
    if (r.ok) {
      setSavedNoteId(r.id);
      toast.success("Saved to your library");
    } else toast.error(r.error);
  };

  const generateExam = async () => {
    if (!chapterText || !stableHash) return;
    setExamLoading(true);
    const r = await genExamQuestions({
      data: {
        text: chapterText,
        classLevel: meta.classLevel as "10" | "12",
        subject: meta.subject,
        contentHash: stableHash,
      },
    });
    setExamLoading(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setExamQs(r.questions as ExamQ[]);
    if (savedNoteId) {
      updateExamQuestions({ data: { id: savedNoteId, examQuestions: r.questions } });
    }
  };

  const generateFlash = async () => {
    if (!chapterText || !stableHash) return;
    setFlashLoading(true);
    const r = await genFlashcards({
      data: {
        text: chapterText,
        classLevel: meta.classLevel,
        subject: meta.subject,
        contentHash: stableHash,
      },
    });
    setFlashLoading(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setFlashcards(r.cards as Flashcard[]);
    setFlashIdx(0);
    setFlashFlipped(false);
  };

  const ensureKeyPoints = async () => {
    if ((currentNotes.key_points?.length ?? 0) > 0) return;
    if (!chapterText || !stableHash || keyLoading) return;
    setKeyLoading(true);
    const r = await genKeyPoints({
      data: {
        text: chapterText,
        classLevel: meta.classLevel,
        subject: meta.subject,
        contentHash: stableHash,
      },
    });
    setKeyLoading(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setCurrentNotes((n) => ({ ...n, key_points: r.keyPoints }));
  };

  const ensureSummary = async () => {
    if ((currentNotes.summary_md?.length ?? 0) > 0) return;
    if (!chapterText || !stableHash || summaryLoading) return;
    setSummaryLoading(true);
    const r = await genSummary({
      data: {
        text: chapterText,
        classLevel: meta.classLevel,
        subject: meta.subject,
        contentHash: stableHash,
      },
    });
    setSummaryLoading(false);
    if (!r.ok) {
      toast.error(r.error);
      return;
    }
    setCurrentNotes((n) => ({
      ...n,
      summary_md: r.summary,
      formulas_definitions: r.formulas?.length ? r.formulas : n.formulas_definitions,
    }));
  };

  const saveEdits = async () => {
    const nextNotes: StudyNotes = {
      ...currentNotes,
      title: editTitle.trim() || currentNotes.title,
      simple_explanation: editSimple,
      detailed_notes_md: editDetailed,
      summary_md: editSummary,
      key_points: editKeys
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean),
    };
    if (savedNoteId) {
      setSaving(true);
      const r = await updateSavedNote({
        data: { id: savedNoteId, title: editTitle.trim() || currentTitle, notes: nextNotes },
      });
      setSaving(false);
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Notes updated");
    }
    setCurrentNotes(nextNotes);
    setCurrentTitle(editTitle.trim() || currentTitle);
    setEditing(false);
  };

  const askChat = async (question = chatQuestion) => {
    const q = question.trim();
    if (!q) return;
    if (!user) {
      toast.error("Please sign in to use chapter chat.");
      return;
    }
    setChatQuestion("");
    setChatMessages((m) => [...m, { role: "user", content: q }]);
    setChatLoading(true);
    const r = await askChapter({
      data: {
        notes: currentNotes,
        question: q,
        classLevel: meta.classLevel,
        subject: meta.subject,
        chapterText,
      },
    });
    setChatLoading(false);
    if (!r.ok) {
      toast.error(r.error);
      setChatMessages((m) => [
        ...m,
        { role: "assistant", content: "I couldn't answer right now. Please try again." },
      ]);
      return;
    }
    setChatMessages((m) => [...m, { role: "assistant", content: r.answer }]);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="rounded-full">
                Class {meta.classLevel}
              </Badge>
              <Badge variant="secondary" className="rounded-full">
                {meta.subject}
              </Badge>
              <span className="truncate text-xs text-muted-foreground">{meta.fileName}</span>
            </div>
            <h2 className="font-display text-3xl font-semibold tracking-tight">
              {currentNotes.title}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Your AI-generated NCERT study pack. Switch tabs to learn, revise and practice.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={onReset} className="rounded-full">
              <RefreshCw className="mr-2 h-4 w-4" /> New
            </Button>
            <Button
              variant="outline"
              onClick={() => downloadNotesPdf(currentNotes)}
              className="rounded-full"
            >
              <Download className="mr-2 h-4 w-4" /> PDF
            </Button>
            <Button variant="outline" onClick={() => setEditing(true)} className="rounded-full">
              <Edit3 className="mr-2 h-4 w-4" /> Edit
            </Button>
            {user ? (
              <Button onClick={save} disabled={saving || !!savedNoteId} className="rounded-full">
                <Save className="mr-2 h-4 w-4" />
                {savedNoteId ? "Saved" : saving ? "Saving…" : "Save to library"}
              </Button>
            ) : (
              <Button asChild className="rounded-full">
                <Link to="/login">
                  <Save className="mr-2 h-4 w-4" /> Sign in to save
                </Link>
              </Button>
            )}
          </div>
        </div>
        {currentNotes.keywords?.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-1.5">
            {currentNotes.keywords.slice(0, 18).map((k) => (
              <span
                key={k}
                className="rounded-full bg-highlight/40 px-2.5 py-1 text-xs font-medium text-highlight-foreground"
              >
                {k}
              </span>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <div className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl font-semibold">Edit saved notes</h3>
              <p className="text-sm text-muted-foreground">
                Changes update the library copy when these notes are saved.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditing(false)}
                className="rounded-full"
              >
                <X className="mr-1 h-4 w-4" /> Cancel
              </Button>
              <Button size="sm" onClick={saveEdits} disabled={saving} className="rounded-full">
                <Check className="mr-1 h-4 w-4" /> Save edits
              </Button>
            </div>
          </div>
          <div className="grid gap-4">
            <Input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Note title"
            />
            <Textarea
              value={editSimple}
              onChange={(e) => setEditSimple(e.target.value)}
              className="min-h-24"
              placeholder="Simple explanation"
            />
            <Textarea
              value={editDetailed}
              onChange={(e) => setEditDetailed(e.target.value)}
              className="min-h-48 font-mono text-xs"
              placeholder="Detailed notes HTML"
            />
            <Textarea
              value={editKeys}
              onChange={(e) => setEditKeys(e.target.value)}
              className="min-h-32"
              placeholder="One key point per line"
            />
            <Textarea
              value={editSummary}
              onChange={(e) => setEditSummary(e.target.value)}
              className="min-h-40 font-mono text-xs"
              placeholder="Summary HTML"
            />
          </div>
        </div>
      )}

      <Tabs
        defaultValue="notes"
        className="space-y-5"
        onValueChange={(v) => {
          if (v === "key") ensureKeyPoints();
          if (v === "summary") ensureSummary();
        }}
      >
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl bg-muted p-1">
          <TabsTrigger value="notes" className="rounded-xl">
            <BookOpen className="mr-1.5 h-4 w-4" /> Notes
          </TabsTrigger>
          <TabsTrigger value="key" className="rounded-xl">
            <Sparkles className="mr-1.5 h-4 w-4" /> Key Points
          </TabsTrigger>
          <TabsTrigger value="practice" className="rounded-xl">
            <ListChecks className="mr-1.5 h-4 w-4" /> Practice
          </TabsTrigger>
          <TabsTrigger value="exam" className="rounded-xl">
            <GraduationCap className="mr-1.5 h-4 w-4" /> Important
          </TabsTrigger>
          {canPredict && (
            <TabsTrigger value="predictor" className="rounded-xl">
              <Target className="mr-1.5 h-4 w-4" /> Board Predictor
            </TabsTrigger>
          )}
          {canFlash && (
            <TabsTrigger value="flash" className="rounded-xl">
              <Layers className="mr-1.5 h-4 w-4" /> Flashcards
            </TabsTrigger>
          )}
          <TabsTrigger value="chat" className="rounded-xl">
            <MessageCircle className="mr-1.5 h-4 w-4" /> Ask AI
          </TabsTrigger>
          <TabsTrigger value="summary" className="rounded-xl">
            <ScrollText className="mr-1.5 h-4 w-4" /> Summary
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notes" className="space-y-6">
          <section className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
            <h3 className="font-display text-xl font-semibold">In simple words</h3>
            <InlineRich
              as="p"
              className="mt-3 leading-relaxed text-foreground/90"
              html={currentNotes.simple_explanation}
            />
          </section>
          <section className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
            <h3 className="mb-2 font-display text-xl font-semibold">Detailed notes</h3>
            <NotesHtml html={currentNotes.detailed_notes_md} />
          </section>
          {currentNotes.concept_breakdown?.length > 0 && (
            <section className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
              <h3 className="mb-4 font-display text-xl font-semibold">Concept breakdown</h3>
              <div className="space-y-5">
                {currentNotes.concept_breakdown.map((c, i) => (
                  <div key={i} className="rounded-2xl bg-muted/60 p-4">
                    <InlineRich as="p" className="font-display text-lg font-semibold text-primary" html={c.concept} />
                    <ol className="mt-2 space-y-1.5 text-sm">
                      {c.steps.map((s, si) => (
                        <li key={si} className="flex gap-2">
                          <span className="font-mono font-semibold text-primary">{si + 1}.</span>
                          <InlineRich html={s} />
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            </section>
          )}
        </TabsContent>

        <TabsContent value="key">
          <div className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="font-display text-xl font-semibold">Quick revision points</h3>
              {currentNotes.key_points?.length > 0 && (
                <Button size="sm" variant="ghost" onClick={ensureKeyPoints} disabled={keyLoading}>
                  <RefreshCw className="mr-1 h-3.5 w-3.5" /> Refresh
                </Button>
              )}
            </div>
            {keyLoading && (
              <p className="text-sm text-muted-foreground">
                <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Pulling key points…
              </p>
            )}
            {!keyLoading && (currentNotes.key_points?.length ?? 0) === 0 && (
              <Button onClick={ensureKeyPoints} className="rounded-full">
                Generate key points
              </Button>
            )}
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {currentNotes.key_points.map((p, i) => (
                <li key={i} className="flex gap-3 rounded-2xl border bg-background/60 p-3">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                    {i + 1}
                  </span>
                  <InlineRich className="text-sm leading-relaxed" html={p} />
                </li>
              ))}
            </ul>
          </div>
        </TabsContent>

        <TabsContent value="practice">
          <PracticeList items={currentNotes.practice_questions} />
        </TabsContent>

        <TabsContent value="exam">
          <div className="space-y-3">
            {currentNotes.important_questions.map((q, i) => (
              <div key={i} className="rounded-2xl border bg-card p-5 shadow-[var(--shadow-soft)]">
                <div className="mb-2 flex items-center gap-2">
                  <Badge className="rounded-full bg-gradient-to-r from-primary to-accent text-primary-foreground">
                    Most likely to be asked
                  </Badge>
                  <span className="text-xs text-muted-foreground">Q{i + 1}</span>
                </div>
                <InlineRich as="p" className="font-medium leading-relaxed" html={q.question} />
                <p className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">
                  Why it matters
                </p>
                <InlineRich as="p" className="text-sm text-muted-foreground" html={q.why_important} />
                <p className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">
                  Model answer
                </p>
                <InlineRich as="p" className="text-sm leading-relaxed" html={q.model_answer} />
              </div>
            ))}
          </div>
        </TabsContent>

        {canPredict && (
          <TabsContent value="predictor" className="space-y-4">
            <div className="rounded-3xl border bg-gradient-to-br from-primary/10 to-accent/10 p-6 shadow-[var(--shadow-soft)]">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground">
                  <Target className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold">
                    CBSE Class {meta.classLevel} Board Predictor
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Most-likely board questions, modeled on the last 5 years of CBSE papers and
                    sample papers.
                  </p>
                </div>
              </div>
              {!examQs && (
                <Button onClick={generateExam} disabled={examLoading} className="mt-4 rounded-full">
                  {examLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Predicting…
                    </>
                  ) : (
                    "Generate predicted questions"
                  )}
                </Button>
              )}
            </div>

            {examQs &&
              examQs.map((q, i) => (
                <div key={i} className="rounded-2xl border bg-card p-5 shadow-[var(--shadow-soft)]">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge className="rounded-full bg-primary text-primary-foreground">
                      {q.marks} marks
                    </Badge>
                    <Badge variant="secondary" className="rounded-full">
                      {q.pattern}
                    </Badge>
                    <Badge variant="outline" className="rounded-full">
                      {q.difficulty}
                    </Badge>
                    <Badge className="rounded-full bg-accent text-accent-foreground">
                      📈 {q.probability}
                    </Badge>
                    <span className="text-xs text-muted-foreground ml-auto">Q{i + 1}</span>
                  </div>
                  <p className="font-medium leading-relaxed">{q.question}</p>
                  <p className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">
                    Model answer (full marks)
                  </p>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{q.model_answer}</p>
                  <p className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">Tip</p>
                  <p className="text-sm text-muted-foreground italic">{q.tips}</p>
                </div>
              ))}
          </TabsContent>
        )}

        {canFlash && (
          <TabsContent value="flash" className="space-y-4">
            <div className="rounded-3xl border bg-gradient-to-br from-accent/10 to-primary/10 p-6 shadow-[var(--shadow-soft)]">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-semibold">Flashcards</h3>
                  <p className="text-sm text-muted-foreground">
                    Quick recall practice — tap a card to flip.
                  </p>
                </div>
              </div>
              {!flashcards && (
                <Button
                  onClick={generateFlash}
                  disabled={flashLoading}
                  className="mt-4 rounded-full"
                >
                  {flashLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Building cards…
                    </>
                  ) : (
                    "Generate flashcards"
                  )}
                </Button>
              )}
            </div>

            {flashcards && flashcards.length > 0 && (
              <div className="space-y-4">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFlashFlipped((f) => !f)}
                  onKeyDown={(e) => {
                    if (e.key === " " || e.key === "Enter") {
                      e.preventDefault();
                      setFlashFlipped((f) => !f);
                    }
                  }}
                  className="select-none cursor-pointer mx-auto w-full min-h-[260px] sm:min-h-[300px] rounded-3xl border bg-card p-8 shadow-[var(--shadow-soft)] flex flex-col justify-center items-center text-center transition-all hover:shadow-[var(--shadow-glow)]"
                >
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-3">
                    {flashFlipped ? "Answer" : "Question"} · Card {flashIdx + 1} of{" "}
                    {flashcards.length}
                  </p>
                  <p className="text-lg sm:text-xl font-medium leading-relaxed whitespace-pre-wrap">
                    {flashFlipped ? flashcards[flashIdx].back : flashcards[flashIdx].front}
                  </p>
                  {!flashFlipped && flashcards[flashIdx].hint && (
                    <p className="mt-4 text-xs text-muted-foreground italic">
                      💡 {flashcards[flashIdx].hint}
                    </p>
                  )}
                  <p className="mt-6 text-[11px] text-muted-foreground">
                    Tap card or press space to flip
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={flashIdx === 0}
                    onClick={() => {
                      setFlashIdx((i) => Math.max(0, i - 1));
                      setFlashFlipped(false);
                    }}
                    className="rounded-full"
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" /> Prev
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setFlashFlipped((f) => !f)}
                    className="rounded-full"
                  >
                    <RotateCw className="h-4 w-4 mr-1" /> Flip
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={flashIdx >= flashcards.length - 1}
                    onClick={() => {
                      setFlashIdx((i) => Math.min(flashcards.length - 1, i + 1));
                      setFlashFlipped(false);
                    }}
                    className="rounded-full"
                  >
                    Next <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
                <div className="text-center">
                  <Button variant="ghost" size="sm" onClick={generateFlash} disabled={flashLoading}>
                    {flashLoading ? "Regenerating…" : "Regenerate cards"}
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>
        )}

        <TabsContent value="chat" className="space-y-4">
          <div className="rounded-3xl border bg-card p-5 shadow-[var(--shadow-soft)]">
            <div className="mb-4 flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/15 text-primary">
                <MessageCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-xl font-semibold">Ask AI about this chapter</h3>
                <p className="text-sm text-muted-foreground">
                  Answers stay based on the current chapter notes.
                </p>
              </div>
            </div>
            <div className="min-h-40 space-y-3 rounded-2xl bg-muted/50 p-3">
              {chatMessages.length === 0 && (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  Ask a doubt, request a simpler explanation, or ask for an example.
                </p>
              )}
              {chatMessages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm leading-relaxed ${m.role === "user" ? "bg-primary text-primary-foreground" : "bg-card border"}`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <p className="text-sm text-muted-foreground">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Thinking…
                </p>
              )}
            </div>
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                askChat();
              }}
            >
              <Input
                value={chatQuestion}
                onChange={(e) => setChatQuestion(e.target.value)}
                placeholder="Ask a question from this chapter…"
              />
              <Button
                type="submit"
                disabled={chatLoading || !chatQuestion.trim()}
                className="shrink-0"
              >
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </TabsContent>

        <TabsContent value="summary" className="space-y-6">
          <section className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-display text-xl font-semibold">Quick revision summary</h3>
              {currentNotes.summary_md?.length > 0 && (
                <Button size="sm" variant="ghost" onClick={ensureSummary} disabled={summaryLoading}>
                  <RefreshCw className="mr-1 h-3.5 w-3.5" /> Refresh
                </Button>
              )}
            </div>
            {summaryLoading && (
              <p className="text-sm text-muted-foreground">
                <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Building summary…
              </p>
            )}
            {!summaryLoading && !currentNotes.summary_md && (
              <Button onClick={ensureSummary} className="rounded-full">
                Generate summary
              </Button>
            )}
            {currentNotes.summary_md && <NotesHtml html={currentNotes.summary_md} />}
          </section>
          {currentNotes.formulas_definitions?.length > 0 && (
            <section className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
              <h3 className="mb-3 font-display text-xl font-semibold">Formulas & definitions</h3>
              <dl className="grid gap-3 sm:grid-cols-2">
                {currentNotes.formulas_definitions.map((f, i) => (
                  <div key={i} className="rounded-2xl bg-muted/60 p-4">
                    <dt className="font-semibold text-primary">{f.term}</dt>
                    <dd className="mt-1 text-sm text-muted-foreground">{f.meaning}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
