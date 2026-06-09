import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2, Sparkles, Loader2, Wand2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { suggestPaperQuestions } from "@/lib/papers.functions";

export type Question = {
  number: string;
  marks: number;
  question: string;
  options?: string[];
  model_answer: string;
};
export type Section = {
  name: string;
  description: string;
  questions: Question[];
};
export type Paper = {
  meta: {
    title: string;
    max_marks: number;
    time_minutes: number;
    general_instructions: string[];
  };
  sections: Section[];
};

type Suggestion = {
  question: string;
  marks: number;
  options?: string[];
  model_answer: string;
  why_suggested: string;
};

function renumber(paper: Paper): Paper {
  let n = 1;
  return {
    ...paper,
    sections: paper.sections.map((s) => ({
      ...s,
      questions: s.questions.map((q) => ({ ...q, number: String(n++) })),
    })),
  };
}

export function PaperEditor({
  paper,
  classLevel,
  subject,
  chapterTitles,
  onChange,
}: {
  paper: Paper;
  classLevel: string;
  subject: string;
  chapterTitles: string[];
  onChange: (p: Paper) => void;
}) {
  const suggest = useServerFn(suggestPaperQuestions);
  const [sugOpen, setSugOpen] = useState(false);
  const [sugSection, setSugSection] = useState<number | null>(null);
  const [sugLoading, setSugLoading] = useState(false);
  const [sugItems, setSugItems] = useState<Suggestion[]>([]);
  const [sugType, setSugType] = useState<"MCQ" | "SA" | "LA" | "CaseStudy">("SA");
  const [sugMarks, setSugMarks] = useState(2);
  const [sugCount, setSugCount] = useState(3);

  const updateMeta = (patch: Partial<Paper["meta"]>) =>
    onChange({ ...paper, meta: { ...paper.meta, ...patch } });

  const updateSection = (idx: number, patch: Partial<Section>) => {
    const next = { ...paper, sections: paper.sections.map((s, i) => (i === idx ? { ...s, ...patch } : s)) };
    onChange(next);
  };

  const updateQuestion = (si: number, qi: number, patch: Partial<Question>) => {
    const next = {
      ...paper,
      sections: paper.sections.map((s, i) =>
        i === si ? { ...s, questions: s.questions.map((q, j) => (j === qi ? { ...q, ...patch } : q)) } : s,
      ),
    };
    onChange(next);
  };

  const deleteQuestion = (si: number, qi: number) => {
    const next = {
      ...paper,
      sections: paper.sections.map((s, i) =>
        i === si ? { ...s, questions: s.questions.filter((_, j) => j !== qi) } : s,
      ),
    };
    onChange(renumber(next));
  };

  const addBlankQuestion = (si: number) => {
    const sec = paper.sections[si];
    const blank: Question = {
      number: "?",
      marks: sec.questions[0]?.marks ?? 1,
      question: "New question…",
      options: [],
      model_answer: "",
    };
    const next = {
      ...paper,
      sections: paper.sections.map((s, i) => (i === si ? { ...s, questions: [...s.questions, blank] } : s)),
    };
    onChange(renumber(next));
  };

  const openSuggest = (si: number) => {
    const sec = paper.sections[si];
    setSugSection(si);
    setSugItems([]);
    // Smart defaults based on section name
    const name = sec.name.toLowerCase();
    if (name.includes("a")) setSugType("MCQ"), setSugMarks(1);
    else if (name.includes("b")) setSugType("SA"), setSugMarks(2);
    else if (name.includes("c")) setSugType("SA"), setSugMarks(3);
    else if (name.includes("d")) setSugType("LA"), setSugMarks(5);
    else if (name.includes("e")) setSugType("CaseStudy"), setSugMarks(4);
    setSugCount(3);
    setSugOpen(true);
  };

  const runSuggest = async () => {
    if (sugSection === null) return;
    const sec = paper.sections[sugSection];
    setSugLoading(true);
    try {
      const r = await suggest({
        data: {
          classLevel,
          subject,
          sectionName: sec.name,
          sectionHint: sec.description,
          marks: sugMarks,
          type: sugType,
          count: sugCount,
          existingQuestions: paper.sections.flatMap((s) => s.questions.map((q) => q.question)),
          chapterTitles,
        },
      });
      if (r.ok) setSugItems(r.suggestions);
      else toast.error(r.error);
    } catch (e) {
      console.error(e);
      toast.error("Could not get suggestions.");
    } finally {
      setSugLoading(false);
    }
  };

  const insertSuggestion = (s: Suggestion) => {
    if (sugSection === null) return;
    const q: Question = {
      number: "?",
      marks: s.marks || sugMarks,
      question: s.question,
      options: s.options ?? [],
      model_answer: s.model_answer,
    };
    const next = {
      ...paper,
      sections: paper.sections.map((sec, i) =>
        i === sugSection ? { ...sec, questions: [...sec.questions, q] } : sec,
      ),
    };
    onChange(renumber(next));
    setSugItems((prev) => prev.filter((x) => x !== s));
    toast.success("Inserted");
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border bg-card p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_120px_120px] gap-3">
          <div>
            <Label className="text-xs uppercase tracking-wide">Title</Label>
            <Input value={paper.meta.title} onChange={(e) => updateMeta({ title: e.target.value })} />
          </div>
          <div>
            <Label className="text-xs uppercase tracking-wide">Time (min)</Label>
            <Input
              type="number"
              value={paper.meta.time_minutes}
              onChange={(e) => updateMeta({ time_minutes: Number(e.target.value) || 0 })}
            />
          </div>
          <div>
            <Label className="text-xs uppercase tracking-wide">Max marks</Label>
            <Input
              type="number"
              value={paper.meta.max_marks}
              onChange={(e) => updateMeta({ max_marks: Number(e.target.value) || 0 })}
            />
          </div>
        </div>
        <div>
          <Label className="text-xs uppercase tracking-wide">General instructions (one per line)</Label>
          <Textarea
            rows={4}
            value={paper.meta.general_instructions.join("\n")}
            onChange={(e) =>
              updateMeta({ general_instructions: e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) })
            }
          />
        </div>
      </div>

      {paper.sections.map((sec, si) => (
        <section key={si} className="rounded-2xl border bg-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 space-y-2">
              <Input
                className="font-display text-lg font-semibold"
                value={sec.name}
                onChange={(e) => updateSection(si, { name: e.target.value })}
              />
              <Input
                placeholder="Section description"
                value={sec.description}
                onChange={(e) => updateSection(si, { description: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Button size="sm" variant="outline" onClick={() => addBlankQuestion(si)}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Add
              </Button>
              <Button size="sm" variant="secondary" onClick={() => openSuggest(si)}>
                <Sparkles className="h-3.5 w-3.5 mr-1" /> Suggest
              </Button>
            </div>
          </div>

          <ol className="mt-4 space-y-4">
            {sec.questions.map((q, qi) => (
              <li key={qi} className="rounded-xl border border-border/60 bg-muted/20 p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline" className="rounded-full">Q{q.number}</Badge>
                  <Input
                    className="h-8 w-20"
                    type="number"
                    value={q.marks}
                    onChange={(e) => updateQuestion(si, qi, { marks: Number(e.target.value) || 0 })}
                  />
                  <span className="text-xs text-muted-foreground">marks</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="ml-auto text-muted-foreground hover:text-destructive h-7 w-7"
                    onClick={() => deleteQuestion(si, qi)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <Textarea
                  rows={2}
                  value={q.question}
                  onChange={(e) => updateQuestion(si, qi, { question: e.target.value })}
                  placeholder="Question"
                />
                {(q.options && q.options.length > 0) ||
                /MCQ/i.test(sec.name) ||
                q.question.toLowerCase().includes("mcq") ? (
                  <div className="mt-2 space-y-1.5">
                    <Label className="text-xs uppercase tracking-wide">Options</Label>
                    {(q.options ?? []).map((opt, oi) => (
                      <div key={oi} className="flex gap-2">
                        <span className="text-xs font-mono text-muted-foreground self-center w-4">
                          {String.fromCharCode(97 + oi)}.
                        </span>
                        <Input
                          value={opt}
                          onChange={(e) => {
                            const opts = [...(q.options ?? [])];
                            opts[oi] = e.target.value;
                            updateQuestion(si, qi, { options: opts });
                          }}
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-9 w-9"
                          onClick={() => {
                            const opts = (q.options ?? []).filter((_, k) => k !== oi);
                            updateQuestion(si, qi, { options: opts });
                          }}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => updateQuestion(si, qi, { options: [...(q.options ?? []), ""] })}
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add option
                    </Button>
                  </div>
                ) : null}
                <div className="mt-2">
                  <Label className="text-xs uppercase tracking-wide">Model answer</Label>
                  <Textarea
                    rows={3}
                    value={q.model_answer}
                    onChange={(e) => updateQuestion(si, qi, { model_answer: e.target.value })}
                  />
                </div>
              </li>
            ))}
            {sec.questions.length === 0 && (
              <li className="text-sm text-muted-foreground italic">No questions yet — add one or ask AI for suggestions.</li>
            )}
          </ol>
        </section>
      ))}

      <Dialog open={sugOpen} onOpenChange={setSugOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wand2 className="h-4 w-4 text-primary" />
              AI suggestions {sugSection !== null && `· ${paper.sections[sugSection].name}`}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs uppercase">Type</Label>
              <Select value={sugType} onValueChange={(v) => setSugType(v as typeof sugType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="MCQ">MCQ</SelectItem>
                  <SelectItem value="SA">Short answer</SelectItem>
                  <SelectItem value="LA">Long answer</SelectItem>
                  <SelectItem value="CaseStudy">Case study</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs uppercase">Marks</Label>
              <Input type="number" min={1} max={10} value={sugMarks}
                onChange={(e) => setSugMarks(Number(e.target.value) || 1)} />
            </div>
            <div>
              <Label className="text-xs uppercase">Count</Label>
              <Input type="number" min={1} max={5} value={sugCount}
                onChange={(e) => setSugCount(Number(e.target.value) || 1)} />
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={runSuggest} disabled={sugLoading}>
              {sugLoading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1.5" />}
              Generate suggestions
            </Button>
          </div>
          <div className="max-h-[50vh] overflow-y-auto space-y-3 mt-2">
            {sugItems.length === 0 && !sugLoading && (
              <p className="text-sm text-muted-foreground text-center py-6">
                Pick the format above and click Generate.
              </p>
            )}
            {sugItems.map((s, i) => (
              <div key={i} className="rounded-xl border bg-muted/20 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium whitespace-pre-wrap flex-1">{s.question}</p>
                  <Button size="sm" variant="default" onClick={() => insertSuggestion(s)}>
                    <Check className="h-3.5 w-3.5 mr-1" /> Insert
                  </Button>
                </div>
                {s.options && s.options.length > 0 && (
                  <ul className="mt-1.5 ml-2 text-sm">
                    {s.options.map((o, oi) => (
                      <li key={oi}>({String.fromCharCode(97 + oi)}) {o}</li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-xs text-muted-foreground italic">{s.why_suggested}</p>
                <details className="mt-1.5 text-xs">
                  <summary className="cursor-pointer text-primary">Model answer</summary>
                  <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{s.model_answer}</p>
                </details>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSugOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
