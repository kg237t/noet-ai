import { useMemo, useState } from "react";
import { Library, Loader2, Zap, BookOpen, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { NCERT_LIBRARY } from "@/data/ncert";
import { fetchNcertPdf } from "@/lib/ncert.functions";
import { toast } from "sonner";

export type NoteDepth = "concise" | "standard" | "deep";

type Props = {
  disabled?: boolean;
  depth?: NoteDepth;
  onDepthChange?: (d: NoteDepth) => void;
  onChapter: (args: {
    file: File;
    classLevel: string;
    subject: string;
    title: string;
  }) => void;
};

const DEPTH_MODES: Array<{
  id: NoteDepth;
  label: string;
  cost: string;
  desc: string;
  icon: typeof Zap;
}> = [
  { id: "concise", label: "Concise", cost: "1×", desc: "Quick revision bullets. Fastest.", icon: Zap },
  { id: "standard", label: "Standard", cost: "1×", desc: "Balanced notes + practice Qs.", icon: BookOpen },
  { id: "deep", label: "Deep dive", cost: "2×", desc: "Exhaustive notes, examples, exam tips.", icon: Sparkles },
];

export function ChapterPicker({ disabled, onChapter, depth, onDepthChange }: Props) {
  const [classLevel, setClassLevel] = useState("10");
  const cls = useMemo(
    () => NCERT_LIBRARY.find((c) => c.classLevel === classLevel),
    [classLevel],
  );

  const hasStreams = (cls?.streams.length ?? 0) > 1;
  const [streamName, setStreamName] = useState<string>(
    cls?.streams[0]?.stream ?? "",
  );
  const stream = useMemo(
    () =>
      hasStreams
        ? (cls?.streams.find((s) => s.stream === streamName) ?? cls?.streams[0])
        : cls?.streams[0],
    [cls, streamName, hasStreams],
  );

  const [subject, setSubject] = useState(stream?.subjects[0]?.subject ?? "");
  const sub = useMemo(
    () =>
      stream?.subjects.find((x) => x.subject === subject) ??
      stream?.subjects[0],
    [stream, subject],
  );
  const [chapterNum, setChapterNum] = useState<string>(
    String(sub?.chapters[0]?.num ?? "1"),
  );
  const [busy, setBusy] = useState(false);

  const onClassChange = (v: string) => {
    setClassLevel(v);
    const c = NCERT_LIBRARY.find((x) => x.classLevel === v);
    const newStream = c?.streams[0];
    setStreamName(newStream?.stream ?? "");
    const s = newStream?.subjects[0];
    setSubject(s?.subject ?? "");
    setChapterNum(String(s?.chapters[0]?.num ?? "1"));
  };
  const onStreamChange = (v: string) => {
    setStreamName(v);
    const s = cls?.streams.find((x) => x.stream === v);
    const sub0 = s?.subjects[0];
    setSubject(sub0?.subject ?? "");
    setChapterNum(String(sub0?.chapters[0]?.num ?? "1"));
  };
  const onSubjectChange = (v: string) => {
    setSubject(v);
    const s = stream?.subjects.find((x) => x.subject === v);
    setChapterNum(String(s?.chapters[0]?.num ?? "1"));
  };

  const fetchAndUse = async () => {
    if (!sub) return;
    const ch = sub.chapters.find((c) => String(c.num) === chapterNum);
    if (!ch) return;
    setBusy(true);
    try {
      const r = await fetchNcertPdf({ data: { url: ch.url } });
      if (!r.ok) {
        toast.error("Couldn't load this chapter", { description: r.error });
        return;
      }
      const bin = atob(r.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const file = new File([bytes], `${ch.title}.pdf`, {
        type: "application/pdf",
      });
      onChapter({
        file,
        classLevel,
        subject,
        title: `Class ${classLevel} ${subject} · Ch ${ch.num}: ${ch.title}`,
      });
    } catch (e) {
      console.error(e);
      toast.error("Something went wrong while loading the chapter.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-3xl border bg-card p-5 shadow-[var(--shadow-soft)]">
      <div className="flex items-center gap-2 mb-4">
        <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary/15 text-primary">
          <Library className="h-4 w-4" />
        </div>
        <div>
          <p className="font-display font-semibold">NCERT Chapter Library</p>
          <p className="text-xs text-muted-foreground">
            Classes 9–12 · all streams. Pick a chapter, we fetch the PDF for you.
          </p>
        </div>
      </div>
      <div
        className={`grid grid-cols-1 gap-3 ${hasStreams ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}
      >
        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-wide">Class</Label>
          <Select value={classLevel} onValueChange={onClassChange}>
            <SelectTrigger className="rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NCERT_LIBRARY.map((c) => (
                <SelectItem key={c.classLevel} value={c.classLevel}>
                  Class {c.classLevel}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {hasStreams && (
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wide">Stream</Label>
            <Select value={streamName} onValueChange={onStreamChange}>
              <SelectTrigger className="rounded-xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {cls?.streams.map((s) => (
                  <SelectItem key={s.stream} value={s.stream ?? ""}>
                    {s.stream}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-wide">Subject</Label>
          <Select value={subject} onValueChange={onSubjectChange}>
            <SelectTrigger className="rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {stream?.subjects.map((s) => (
                <SelectItem key={s.subject} value={s.subject}>
                  {s.subject}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-wide">Chapter</Label>
          <Select value={chapterNum} onValueChange={setChapterNum}>
            <SelectTrigger className="rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {sub?.chapters.map((ch) => (
                <SelectItem key={ch.num} value={String(ch.num)}>
                  {ch.num}. {ch.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {onDepthChange && (
        <div className="mt-4 space-y-2">
          <Label className="text-xs uppercase tracking-wide">Generation depth</Label>
          <div className="grid grid-cols-3 gap-2">
            {DEPTH_MODES.map((m) => {
              const active = (depth ?? "standard") === m.id;
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onDepthChange(m.id)}
                  className={`group rounded-2xl border p-3 text-left transition ${
                    active
                      ? "border-primary bg-primary/10 shadow-[var(--shadow-soft)]"
                      : "border-border/60 bg-muted/20 hover:border-primary/40 hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className={`grid h-7 w-7 place-items-center rounded-lg ${active ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground"}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <span className={`text-[10px] font-mono rounded-full px-1.5 py-0.5 ${active ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>
                      {m.cost} quota
                    </span>
                  </div>
                  <p className={`mt-2 text-sm font-semibold ${active ? "text-primary" : ""}`}>{m.label}</p>
                  <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">{m.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <Button
        onClick={fetchAndUse}
        disabled={disabled || busy}
        className="mt-4 w-full rounded-xl"
      >
        {busy ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading chapter…
          </>
        ) : (
          "Generate notes for this chapter"
        )}
      </Button>
    </div>
  );
}
