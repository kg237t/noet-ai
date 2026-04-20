import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, CheckCircle2 } from "lucide-react";
import type { PracticeQuestion, Difficulty } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const difficultyStyles: Record<Difficulty, string> = {
  Easy: "bg-success/15 text-success border-success/30",
  Medium: "bg-warning/20 text-warning-foreground border-warning/40",
  Hard: "bg-destructive/15 text-destructive border-destructive/30",
};

export function PracticeList({ items }: { items: PracticeQuestion[] }) {
  const [filter, setFilter] = useState<Difficulty | "All">("All");
  const [open, setOpen] = useState<Record<number, boolean>>({});

  const filtered = useMemo(
    () => (filter === "All" ? items : items.filter((q) => q.difficulty === filter)),
    [filter, items],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(["All", "Easy", "Medium", "Hard"] as const).map((d) => (
          <Button
            key={d}
            size="sm"
            variant={filter === d ? "default" : "outline"}
            onClick={() => setFilter(d)}
            className="rounded-full"
          >
            {d}
          </Button>
        ))}
      </div>
      <ul className="space-y-3">
        {filtered.map((q, i) => {
          const idx = items.indexOf(q);
          const isOpen = !!open[idx];
          return (
            <motion.li
              key={`${idx}-${i}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.03 }}
              className="rounded-2xl border bg-card p-4 shadow-[var(--shadow-soft)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="rounded-full">
                      {q.type}
                    </Badge>
                    <Badge className={cn("rounded-full border", difficultyStyles[q.difficulty])}>
                      {q.difficulty}
                    </Badge>
                  </div>
                  <p className="font-medium leading-relaxed">{q.question}</p>
                  {q.type === "MCQ" && q.options && (
                    <ol className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                      {q.options.map((opt, oi) => (
                        <li key={oi} className="flex gap-2">
                          <span className="font-mono text-primary">
                            {String.fromCharCode(65 + oi)}.
                          </span>
                          <span>{opt}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setOpen((s) => ({ ...s, [idx]: !s[idx] }))}
                  className="shrink-0"
                >
                  {isOpen ? "Hide" : "Show"} answer
                  <ChevronDown
                    className={cn("ml-1 h-4 w-4 transition-transform", isOpen && "rotate-180")}
                  />
                </Button>
              </div>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 rounded-xl bg-muted/60 p-4">
                      <p className="flex items-center gap-2 text-sm font-semibold text-success">
                        <CheckCircle2 className="h-4 w-4" /> Answer
                      </p>
                      <p className="mt-1 text-sm leading-relaxed">{q.answer}</p>
                      <p className="mt-3 text-xs uppercase tracking-wide text-muted-foreground">
                        Explanation
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {q.explanation}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
