import { useEffect, useMemo, useState } from "react";
import DOMPurify from "isomorphic-dompurify";

type Props = { html: string; className?: string };

// Lightweight, safe HTML renderer for AI-generated study notes.
// We allow only the small subset of tags we asked the model to use.
const ALLOWED_TAGS = ["h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "em", "mark", "br"];

export function NotesHtml({ html, className }: Props) {
  const [clean, setClean] = useState("");

  useEffect(() => {
    setClean(
      DOMPurify.sanitize(html ?? "", {
        ALLOWED_TAGS,
        ALLOWED_ATTR: [],
      }),
    );
  }, [html]);

  const safe = useMemo(() => clean, [clean]);

  return (
    <div
      className={`prose-notes max-w-none ${className ?? ""}`}
      dangerouslySetInnerHTML={{ __html: safe }}
    />
  );
}
