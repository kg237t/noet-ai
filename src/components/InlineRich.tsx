import { useMemo } from "react";
import DOMPurify from "isomorphic-dompurify";

// Renders short inline strings that may contain a few HTML tags coming
// from the AI (e.g. <strong>, <em>, <mark>). Keeps it a <span> so it can
// drop into list items, paragraphs, etc. without breaking layout.
const ALLOWED_TAGS = ["strong", "b", "em", "i", "u", "mark", "br", "code", "span"];

type Props = {
  html?: string | null;
  className?: string;
  as?: "span" | "p" | "div";
};

export function InlineRich({ html, className, as = "span" }: Props) {
  const clean = useMemo(
    () =>
      DOMPurify.sanitize(html ?? "", {
        ALLOWED_TAGS,
        ALLOWED_ATTR: [],
      }),
    [html],
  );
  const Tag = as as "span";
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: clean }} />;
}
