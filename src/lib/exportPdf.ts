import jsPDF from "jspdf";
import type { StudyNotes } from "@/lib/types";

// Strip HTML tags down to plain text with rough structure preservation.
function htmlToPlain(html: string): string {
  return html
    .replace(/<\s*br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(p|li|h2|h3|h4)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function downloadNotesPdf(notes: StudyNotes) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxW = pageW - margin * 2;
  let y = margin;

  const ensure = (h: number) => {
    if (y + h > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const writeText = (text: string, opts: { size: number; bold?: boolean; gap?: number }) => {
    doc.setFont("helvetica", opts.bold ? "bold" : "normal");
    doc.setFontSize(opts.size);
    const lines = doc.splitTextToSize(text, maxW) as string[];
    for (const line of lines) {
      ensure(opts.size + 4);
      doc.text(line, margin, y);
      y += opts.size + 4;
    }
    y += opts.gap ?? 6;
  };

  const heading = (t: string) => writeText(t, { size: 16, bold: true, gap: 4 });
  const sub = (t: string) => writeText(t, { size: 13, bold: true, gap: 2 });
  const body = (t: string) => writeText(t, { size: 11, gap: 4 });

  // Title
  writeText(notes.title || "Study Notes", { size: 22, bold: true, gap: 10 });
  doc.setDrawColor(180);
  doc.line(margin, y, pageW - margin, y);
  y += 14;

  heading("Simple Explanation");
  body(notes.simple_explanation);

  doc.addPage();
  y = margin;
  heading("Detailed Notes");
  body(htmlToPlain(notes.detailed_notes_md));

  doc.addPage();
  y = margin;
  heading("Key Points");
  notes.key_points.forEach((p) => body(`• ${p}`));

  if (notes.concept_breakdown?.length) {
    heading("Concept Breakdown");
    notes.concept_breakdown.forEach((c) => {
      sub(c.concept);
      c.steps.forEach((s, i) => body(`${i + 1}. ${s}`));
    });
  }

  doc.addPage();
  y = margin;
  heading("Practice Questions");
  notes.practice_questions.forEach((q, i) => {
    sub(`${i + 1}. [${q.type} · ${q.difficulty}] ${q.question}`);
    if (q.options) {
      q.options.forEach((o, oi) => body(`   ${String.fromCharCode(65 + oi)}. ${o}`));
    }
    body(`Answer: ${q.answer}`);
    body(`Why: ${q.explanation}`);
  });

  doc.addPage();
  y = margin;
  heading("Most Likely Exam Questions");
  notes.important_questions.forEach((q, i) => {
    sub(`${i + 1}. ${q.question}`);
    body(`Why important: ${q.why_important}`);
    body(`Model answer: ${q.model_answer}`);
  });

  doc.addPage();
  y = margin;
  heading("Quick Revision Summary");
  body(htmlToPlain(notes.summary_md));

  if (notes.formulas_definitions?.length) {
    heading("Formulas & Definitions");
    notes.formulas_definitions.forEach((f) => body(`• ${f.term}: ${f.meaning}`));
  }

  if (notes.keywords?.length) {
    heading("Keywords");
    body(notes.keywords.join(" · "));
  }

  const safeTitle = (notes.title || "study-notes").replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  doc.save(`${safeTitle}.pdf`);
}
