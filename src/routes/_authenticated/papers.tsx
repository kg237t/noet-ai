import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, ScrollText, Printer, Loader2, BookMarked, PenLine, Users, Pencil, Eye } from "lucide-react";
import { PaperEditor, type Paper as EditablePaper } from "@/components/PaperEditor";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { NCERT_LIBRARY } from "@/data/ncert";
import { fetchNcertPdf } from "@/lib/ncert.functions";
import { generateQuestionPaper } from "@/lib/papers.functions";
import { savePaper } from "@/lib/library.functions";
import { listMyClasses } from "@/lib/classes.functions";
import { createTestFromPaper } from "@/lib/tests.functions";
import { extractPdfTextFromBase64 } from "@/lib/pdf";

export const Route = createFileRoute("/_authenticated/papers")({
  head: () => ({ meta: [{ title: "Question Paper Generator · Noetrix" }] }),
  component: PapersPage,
});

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

function PapersPage() {
  const navigate = useNavigate();
  const [classLevel, setClassLevel] = useState("10");
  const [streamName, setStreamName] = useState<string>("");
  const [subject, setSubject] = useState<string>("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [phase, setPhase] = useState<"idle" | "loading" | "done">("idle");
  const [phaseMsg, setPhaseMsg] = useState("");
  const [paper, setPaper] = useState<PaperData | null>(null);
  const [showAnswers, setShowAnswers] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const fetchPdf = useServerFn(fetchNcertPdf);
  const genPaper = useServerFn(generateQuestionPaper);
  const savePaperFn = useServerFn(savePaper);
  const [saving, setSaving] = useState(false);

  const fetchClasses = useServerFn(listMyClasses);
  const assignFn = useServerFn(createTestFromPaper);
  const [assignOpen, setAssignOpen] = useState(false);
  const [teaching, setTeaching] = useState<Array<{ id: string; name: string }>>([]);
  const [assignClassId, setAssignClassId] = useState("");
  const [assignTitle, setAssignTitle] = useState("");
  const [assignDuration, setAssignDuration] = useState("60");
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    if (!assignOpen) return;
    fetchClasses().then((r) => {
      if (r.ok) setTeaching(r.teaching as Array<{ id: string; name: string }>);
    });
  }, [assignOpen]);

  const openAssign = () => {
    if (!paper) return;
    setAssignTitle(paper.meta.title);
    setAssignOpen(true);
  };

  const assign = async () => {
    if (!paper || !activeSubject) return;
    if (!assignClassId) { toast.error("Pick a class first."); return; }
    setAssigning(true);
    try {
      const r = await assignFn({
        data: {
          classId: assignClassId,
          title: assignTitle.trim() || paper.meta.title,
          classLevel,
          subject: activeSubject.subject,
          durationMinutes: Math.max(5, Math.min(360, Number(assignDuration) || 60)),
          paper,
        },
      });
      if (r.ok) {
        toast.success("Assigned to class");
        setAssignOpen(false);
        navigate({ to: "/test-results/$id", params: { id: r.testId } });
      } else toast.error(r.error);
    } catch (e) { console.error(e); toast.error("Could not assign the paper."); }
    finally { setAssigning(false); }
  };

  const cls = useMemo(() => NCERT_LIBRARY.find((c) => c.classLevel === classLevel), [classLevel]);
  const streams = cls?.streams ?? [];
  const hasStreams = streams.some((s) => s.stream);
  const activeStream = hasStreams
    ? streams.find((s) => s.stream === streamName) ?? streams[0]
    : streams[0];
  const subjects = activeStream?.subjects ?? [];
  const activeSubject = subjects.find((s) => s.subject === subject) ?? subjects[0];

  const toggle = (num: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(num)) next.delete(num);
      else if (next.size < 10) next.add(num);
      else toast.error("Max 10 chapters");
      return next;
    });
  };

  const generate = async () => {
    if (!activeSubject || selected.size === 0) {
      toast.error("Pick at least one chapter");
      return;
    }
    setPhase("loading");
    setPaper(null);
    try {
      const chapters = activeSubject.chapters.filter((c) => selected.has(c.num));
      const chapterTexts: { title: string; text: string }[] = [];
      for (let i = 0; i < chapters.length; i++) {
        const ch = chapters[i];
        setPhaseMsg(`Loading chapter ${i + 1}/${chapters.length}: ${ch.title}…`);
        const res = await fetchPdf({ data: { url: ch.url } });
        if (!res.ok) {
          toast.error(`Could not load: ${ch.title}`, { description: res.error });
          setPhase("idle");
          return;
        }
        setPhaseMsg(`Extracting text from chapter ${i + 1}…`);
        const text = await extractPdfTextFromBase64(res.base64);
        if (text.length < 200) {
          toast.error(`Could not read text from: ${ch.title}`);
          setPhase("idle");
          return;
        }
        chapterTexts.push({ title: ch.title, text });
      }
      setPhaseMsg("Generating board-style question paper…");
      const out = await genPaper({
        data: {
          classLevel,
          subject: activeSubject.subject,
          chapterTexts,
          paperType: "board",
        },
      });
      if (!out.ok) {
        toast.error(out.error);
        setPhase("idle");
        return;
      }
      setPaper(out.paper as PaperData);
      setPhase("done");
      toast.success(out.cached ? "Loaded from cache ⚡" : "Your paper is ready!");
    } catch (e) {
      console.error(e);
      toast.error("Something went wrong");
      setPhase("idle");
    }
  };

  const saveToLibrary = async () => {
    if (!paper || !activeSubject) return;
    setSaving(true);
    try {
      const r = await savePaperFn({
        data: {
          title: paper.meta.title,
          classLevel,
          subject: activeSubject.subject,
          paper,
        },
      });
      if (r.ok) toast.success("Saved to library");
      else toast.error(r.error);
    } finally {
      setSaving(false);
    }
  };

  const takeSelfTest = () => {
    if (!paper || !activeSubject) return;
    sessionStorage.setItem(
      "noetrix.selftest",
      JSON.stringify({ title: paper.meta.title, classLevel, subject: activeSubject.subject, paper }),
    );
    navigate({ to: "/selftest-take" });
  };

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b border-border/60 print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          {paper && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant={editMode ? "default" : "outline"}
                size="sm"
                onClick={() => setEditMode((s) => !s)}
              >
                {editMode ? <><Eye className="h-4 w-4 mr-1.5" /> Preview</> : <><Pencil className="h-4 w-4 mr-1.5" /> Edit</>}
              </Button>
              <Button variant="default" size="sm" onClick={takeSelfTest}>
                <PenLine className="h-4 w-4 mr-1.5" /> Take as self-test
              </Button>
              <Button variant="secondary" size="sm" onClick={openAssign}>
                <Users className="h-4 w-4 mr-1.5" /> Assign to class
              </Button>
              <Button variant="outline" size="sm" onClick={saveToLibrary} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <BookMarked className="h-4 w-4 mr-1.5" />}
                Save to library
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowAnswers((s) => !s)}>
                {showAnswers ? "Hide answers" : "Show answers"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-1.5" /> Print / PDF
              </Button>
            </div>
          )}
        </div>
      </header>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign paper to a class</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Class</Label>
              {teaching.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  You don't teach any classes yet. Create one from the Classes page first.
                </p>
              ) : (
                <Select value={assignClassId} onValueChange={setAssignClassId}>
                  <SelectTrigger><SelectValue placeholder="Pick a class" /></SelectTrigger>
                  <SelectContent>
                    {teaching.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Test title</Label>
              <Input value={assignTitle} onChange={(e) => setAssignTitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Duration (minutes)</Label>
              <Input type="number" min={5} max={360} value={assignDuration}
                onChange={(e) => setAssignDuration(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button onClick={assign} disabled={assigning || teaching.length === 0}>
              {assigning ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}
              Assign &amp; publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {!paper && (
          <>
            <div className="text-center mb-8 print:hidden">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
                <ScrollText className="h-7 w-7" />
              </div>
              <h1 className="mt-4 font-display text-3xl font-semibold">Question Paper Generator</h1>
              <p className="mt-2 text-muted-foreground">
                Pick chapters → get a board-style paper with model answers.
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label>Class</Label>
                  <Select value={classLevel} onValueChange={(v) => { setClassLevel(v); setSelected(new Set()); setSubject(""); setStreamName(""); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {NCERT_LIBRARY.map((c) => (
                        <SelectItem key={c.classLevel} value={c.classLevel}>Class {c.classLevel}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {hasStreams && (
                  <div className="space-y-1.5">
                    <Label>Stream</Label>
                    <Select value={streamName || streams[0]?.stream} onValueChange={(v) => { setStreamName(v); setSubject(""); setSelected(new Set()); }}>
                      <SelectTrigger><SelectValue placeholder="Pick stream" /></SelectTrigger>
                      <SelectContent>
                        {streams.map((s) => (
                          <SelectItem key={s.stream} value={s.stream!}>{s.stream}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label>Subject</Label>
                  <Select value={subject || subjects[0]?.subject} onValueChange={(v) => { setSubject(v); setSelected(new Set()); }}>
                    <SelectTrigger><SelectValue placeholder="Pick subject" /></SelectTrigger>
                    <SelectContent>
                      {subjects.map((s) => (
                        <SelectItem key={s.subject} value={s.subject}>{s.subject}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {activeSubject && (
                <div>
                  <p className="text-sm text-muted-foreground mb-2">
                    Pick 1–10 chapters ({selected.size} selected)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-80 overflow-auto rounded-lg border p-3">
                    {activeSubject.chapters.map((ch) => (
                      <label key={ch.num} className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/50 cursor-pointer">
                        <Checkbox
                          checked={selected.has(ch.num)}
                          onCheckedChange={() => toggle(ch.num)}
                        />
                        <span className="text-sm">Ch {ch.num}. {ch.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <Button onClick={generate} disabled={phase === "loading" || selected.size === 0} className="w-full">
                {phase === "loading" ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> {phaseMsg || "Working…"}</>
                ) : (
                  "Generate Question Paper"
                )}
              </Button>
            </div>
          </>
        )}

        {paper && editMode && (
          <>
            <PaperEditor
              paper={paper as EditablePaper}
              classLevel={classLevel}
              subject={activeSubject?.subject ?? subject}
              chapterTitles={
                activeSubject?.chapters.filter((c) => selected.has(c.num)).map((c) => c.title) ?? []
              }
              onChange={(p) => setPaper(p as PaperData)}
            />
            <div className="mt-8 text-center print:hidden">
              <Button variant="outline" onClick={() => { setPaper(null); setPhase("idle"); setEditMode(false); }}>
                Generate another paper
              </Button>
            </div>
          </>
        )}

        {paper && !editMode && (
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
            <div className="mt-8 text-center print:hidden">
              <Button variant="outline" onClick={() => { setPaper(null); setPhase("idle"); }}>
                Generate another paper
              </Button>
            </div>
          </article>
        )}
      </main>
    </div>
  );
}
