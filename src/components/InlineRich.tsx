import { useEffect, useMemo, useRef } from "react";
import DOMPurify from "isomorphic-dompurify";
import renderMathInElement from "katex/contrib/auto-render";

// Renders short inline strings that may contain a few HTML tags coming
// from the AI (e.g. <strong>, <em>, <mark>) plus LaTeX math delimited by
// $...$ or $$...$$.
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
  const ref = useRef<HTMLElement | null>(null);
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
  }, [clean]);
  const Tag = as as "span";
  return (
    <Tag
      ref={ref as React.Ref<HTMLSpanElement>}
      className={className}
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  );
}
