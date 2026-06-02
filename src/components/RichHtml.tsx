import { useEffect, useState } from "react";
import DOMPurify from "isomorphic-dompurify";

type Props = { html: string; className?: string };

// Renderer for user-authored rich text (from RichTextEditor).
// Allows a broader, still-safe subset than AI study notes.
const ALLOWED_TAGS = [
  "h1", "h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "b", "em", "i",
  "u", "s", "strike", "mark", "br", "blockquote", "pre", "code", "a", "hr", "span", "div",
];

export function RichHtml({ html, className }: Props) {
  const [clean, setClean] = useState("");
  useEffect(() => {
    setClean(
      DOMPurify.sanitize(html ?? "", {
        ALLOWED_TAGS,
        ALLOWED_ATTR: ["href", "target", "rel"],
      }),
    );
  }, [html]);

  return (
    <div
      className={`prose-editor max-w-none ${className ?? ""}`}
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  );
}