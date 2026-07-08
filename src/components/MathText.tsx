import { useMemo } from "react";
import katex from "katex";

// Split a plain string on $$...$$ and $...$ math segments and render each
// math segment through KaTeX. Falls back to text on error.
// Also strips a few HTML-ish leftovers (<strong>, <b>, <em>, <i>) so if the
// model still slips those in the option text they don't render as literal
// "<strong>foo</strong>" to the user.
function stripBasicTags(s: string): string {
  return s
    .replace(/<\/?(?:strong|b|em|i|u|mark|span|p|br)\s*\/?>/gi, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

type Seg = { kind: "text" | "inline" | "block"; value: string };

function tokenize(input: string): Seg[] {
  const out: Seg[] = [];
  const s = input;
  let i = 0;
  while (i < s.length) {
    // block $$...$$
    if (s.startsWith("$$", i)) {
      const end = s.indexOf("$$", i + 2);
      if (end !== -1) {
        out.push({ kind: "block", value: s.slice(i + 2, end) });
        i = end + 2;
        continue;
      }
    }
    // inline $...$ (not part of $$)
    if (s[i] === "$") {
      const end = s.indexOf("$", i + 1);
      if (end !== -1) {
        out.push({ kind: "inline", value: s.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    // find next $ to chunk plain text
    const next = s.indexOf("$", i);
    if (next === -1) {
      out.push({ kind: "text", value: s.slice(i) });
      break;
    } else {
      out.push({ kind: "text", value: s.slice(i, next) });
      i = next;
    }
  }
  return out;
}

function renderMath(expr: string, display: boolean): string {
  try {
    return katex.renderToString(expr, {
      throwOnError: false,
      displayMode: display,
      output: "html",
      strict: "ignore",
    });
  } catch {
    return (display ? "$$" : "$") + expr + (display ? "$$" : "$");
  }
}

export function MathText({
  children,
  className,
  as = "span",
}: {
  children?: string | null;
  className?: string;
  as?: "span" | "p" | "div";
}) {
  const html = useMemo(() => {
    const raw = stripBasicTags(children ?? "");
    const segs = tokenize(raw);
    return segs
      .map((seg) => {
        if (seg.kind === "text") {
          // escape
          return seg.value
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
        }
        return renderMath(seg.value, seg.kind === "block");
      })
      .join("");
  }, [children]);
  const Tag = as as "span";
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
