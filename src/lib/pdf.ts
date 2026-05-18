// Client-side PDF text extraction using pdf.js.
// Loaded lazily so pdfjs (which references `require` in its UMD entry)
// never runs during SSR in the Cloudflare Worker bundle.
type PdfJs = typeof import("pdfjs-dist");
let pdfjsPromise: Promise<PdfJs> | null = null;
async function getPdfjs(): Promise<PdfJs> {
  if (typeof window === "undefined") {
    throw new Error("PDF parsing must run in the browser");
  }
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const lib = await import("pdfjs-dist");
      const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
      lib.GlobalWorkerOptions.workerSrc = workerUrl;
      return lib;
    })();
  }
  return pdfjsPromise;
}

export async function extractPdfText(
  file: File,
  onProgress?: (p: { page: number; total: number }) => void,
): Promise<{ text: string; pages: number; isLikelyScanned: boolean }> {
  const pdfjsLib = await getPdfjs();
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  let fullText = "";
  let nonEmptyChars = 0;
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((it: any) => ("str" in it ? it.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    nonEmptyChars += pageText.length;
    fullText += `\n\n[Page ${i}]\n${pageText}`;
    onProgress?.({ page: i, total: pdf.numPages });
  }
  // Heuristic: if avg chars per page is very low, it's likely a scanned PDF.
  const avg = nonEmptyChars / Math.max(pdf.numPages, 1);
  return { text: fullText.trim(), pages: pdf.numPages, isLikelyScanned: avg < 100 };
}

export async function extractPdfTextFromBase64(base64: string): Promise<string> {
  const pdfjsLib = await getPdfjs();
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  let out = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    out += content.items.map((it: any) => ("str" in it ? it.str : "")).join(" ") + "\n";
  }
  return out.replace(/\s+/g, " ").trim();
}
