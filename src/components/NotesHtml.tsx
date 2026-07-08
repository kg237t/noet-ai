import { useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "isomorphic-dompurify";
import renderMathInElement from "katex/contrib/auto-render";

type Props = { html: string; className?: string };

// Lightweight, safe HTML renderer for AI-generated study notes.
// We allow only the small subset of tags we asked the model to use, then
// run KaTeX auto-render so $...$ / $$...$$ segments become real math.
const ALLOWED_TAGS = ["h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "em", "mark", "br"];

export function NotesHtml({ html, className }: Props) {
  const [clean, setClean] = useState("");
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setClean(
      DOMPurify.sanitize(html ?? "", {
        ALLOWED_TAGS,
        ALLOWED_ATTR: [],
      }),
    );
  }, [html]);

  const safe = useMemo(() => clean, [clean]);

  useEffect(() => {
    if (!ref.current) return;
    try {
      renderMathInElement(ref.current, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false },
          { left: "\\[", right: "\\]", display: true },
        ],
        throwOnError: false,
        strict: "ignore",
      });
    } catch {
      /* ignore */
    }
  }, [safe]);

  return (
    <div
      ref={ref}
      className={`prose-notes max-w-none ${className ?? ""}`}
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  );
}
