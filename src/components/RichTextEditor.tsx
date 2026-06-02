import { useEffect, useRef } from "react";
import {
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Quote,
  Code,
  Undo,
  Redo,
  Strikethrough,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
};

type Cmd = {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  run: () => void;
};

/**
 * Lightweight Notion-style rich text editor built on contentEditable.
 * Stores HTML. Render saved HTML through a DOMPurify-sanitized view.
 */
export function RichTextEditor({ value, onChange, placeholder, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // Keep the DOM in sync only when the incoming value differs (avoids caret jumps).
  useEffect(() => {
    const el = ref.current;
    if (el && el.innerHTML !== value) {
      el.innerHTML = value || "";
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exec = (command: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(command, false, arg);
    if (ref.current) onChange(ref.current.innerHTML);
  };

  const commands: Cmd[][] = [
    [
      { icon: Heading1, label: "Heading 1", run: () => exec("formatBlock", "<h1>") },
      { icon: Heading2, label: "Heading 2", run: () => exec("formatBlock", "<h2>") },
      { icon: Quote, label: "Quote", run: () => exec("formatBlock", "<blockquote>") },
    ],
    [
      { icon: Bold, label: "Bold", run: () => exec("bold") },
      { icon: Italic, label: "Italic", run: () => exec("italic") },
      { icon: Underline, label: "Underline", run: () => exec("underline") },
      { icon: Strikethrough, label: "Strikethrough", run: () => exec("strikeThrough") },
    ],
    [
      { icon: List, label: "Bulleted list", run: () => exec("insertUnorderedList") },
      { icon: ListOrdered, label: "Numbered list", run: () => exec("insertOrderedList") },
      { icon: Code, label: "Code block", run: () => exec("formatBlock", "<pre>") },
    ],
    [
      { icon: Undo, label: "Undo", run: () => exec("undo") },
      { icon: Redo, label: "Redo", run: () => exec("redo") },
    ],
  ];

  return (
    <div className={cn("rounded-2xl border bg-card shadow-[var(--shadow-soft)]", className)}>
      <div className="sticky top-16 z-10 flex flex-wrap items-center gap-1 rounded-t-2xl border-b bg-card/95 p-2 backdrop-blur">
        {commands.map((group, gi) => (
          <div key={gi} className="flex items-center gap-0.5">
            {gi > 0 && <span className="mx-1 h-5 w-px bg-border" />}
            {group.map((c) => (
              <button
                key={c.label}
                type="button"
                title={c.label}
                aria-label={c.label}
                onMouseDown={(e) => {
                  e.preventDefault();
                  c.run();
                }}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <c.icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        ))}
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder ?? "Start writing…"}
        onInput={(e) => onChange((e.target as HTMLDivElement).innerHTML)}
        className="prose-editor min-h-[360px] max-w-none px-5 py-4 text-[15px] leading-relaxed outline-none focus:outline-none"
      />
    </div>
  );
}