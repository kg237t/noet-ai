import { motion } from "framer-motion";
import {
  BookOpen,
  Sparkles,
  ListChecks,
  GraduationCap,
  ScrollText,
  Download,
  RefreshCw,
} from "lucide-react";
import type { StudyNotes } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NotesHtml } from "./NotesHtml";
import { PracticeList } from "./PracticeList";
import { downloadNotesPdf } from "@/lib/exportPdf";

type Props = {
  notes: StudyNotes;
  meta: { classLevel: string; subject: string; fileName: string };
  onReset: () => void;
};

export function StudyView({ notes, meta, onReset }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-6"
    >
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
              {notes.title}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Your AI-generated NCERT study pack. Switch tabs to learn, revise and practice.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onReset} className="rounded-full">
              <RefreshCw className="mr-2 h-4 w-4" /> New PDF
            </Button>
            <Button onClick={() => downloadNotesPdf(notes)} className="rounded-full">
              <Download className="mr-2 h-4 w-4" /> Download PDF
            </Button>
          </div>
        </div>
        {notes.keywords?.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-1.5">
            {notes.keywords.slice(0, 18).map((k) => (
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

      <Tabs defaultValue="notes" className="space-y-5">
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
          <TabsTrigger value="summary" className="rounded-xl">
            <ScrollText className="mr-1.5 h-4 w-4" /> Summary
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notes" className="space-y-6">
          <section className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
            <h3 className="font-display text-xl font-semibold">In simple words</h3>
            <p className="mt-3 leading-relaxed text-foreground/90">{notes.simple_explanation}</p>
          </section>
          <section className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
            <h3 className="mb-2 font-display text-xl font-semibold">Detailed notes</h3>
            <NotesHtml html={notes.detailed_notes_md} />
          </section>
          {notes.concept_breakdown?.length > 0 && (
            <section className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
              <h3 className="mb-4 font-display text-xl font-semibold">Concept breakdown</h3>
              <div className="space-y-5">
                {notes.concept_breakdown.map((c, i) => (
                  <div key={i} className="rounded-2xl bg-muted/60 p-4">
                    <p className="font-display text-lg font-semibold text-primary">{c.concept}</p>
                    <ol className="mt-2 space-y-1.5 text-sm">
                      {c.steps.map((s, si) => (
                        <li key={si} className="flex gap-2">
                          <span className="font-mono font-semibold text-primary">{si + 1}.</span>
                          <span>{s}</span>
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
            <h3 className="mb-4 font-display text-xl font-semibold">Quick revision points</h3>
            <ul className="grid gap-2.5 sm:grid-cols-2">
              {notes.key_points.map((p, i) => (
                <motion.li
                  key={i}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.02 }}
                  className="flex gap-3 rounded-2xl border bg-background/60 p-3"
                >
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
                    {i + 1}
                  </span>
                  <span className="text-sm leading-relaxed">{p}</span>
                </motion.li>
              ))}
            </ul>
          </div>
        </TabsContent>

        <TabsContent value="practice">
          <PracticeList items={notes.practice_questions} />
        </TabsContent>

        <TabsContent value="exam">
          <div className="space-y-3">
            {notes.important_questions.map((q, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="rounded-2xl border bg-card p-5 shadow-[var(--shadow-soft)]"
              >
                <div className="mb-2 flex items-center gap-2">
                  <Badge className="rounded-full bg-gradient-to-r from-primary to-accent text-primary-foreground">
                    Most likely to be asked
                  </Badge>
                  <span className="text-xs text-muted-foreground">Q{i + 1}</span>
                </div>
                <p className="font-medium leading-relaxed">{q.question}</p>
                <p className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">
                  Why it matters
                </p>
                <p className="text-sm text-muted-foreground">{q.why_important}</p>
                <p className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">
                  Model answer
                </p>
                <p className="text-sm leading-relaxed">{q.model_answer}</p>
              </motion.div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="summary" className="space-y-6">
          <section className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
            <h3 className="mb-3 font-display text-xl font-semibold">Quick revision summary</h3>
            <NotesHtml html={notes.summary_md} />
          </section>
          {notes.formulas_definitions?.length > 0 && (
            <section className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
              <h3 className="mb-3 font-display text-xl font-semibold">Formulas & definitions</h3>
              <dl className="grid gap-3 sm:grid-cols-2">
                {notes.formulas_definitions.map((f, i) => (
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
    </motion.div>
  );
}
