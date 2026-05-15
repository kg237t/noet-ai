import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Server-side proxy for fetching NCERT chapter PDFs.
// Domain-restricted so the endpoint cannot be abused as an open proxy.
const InputSchema = z.object({
  url: z.string().url(),
});

const ALLOWED_HOSTS = new Set(["ncert.nic.in", "www.ncert.nic.in"]);

export const fetchNcertPdf = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    let parsed: URL;
    try {
      parsed = new URL(data.url);
    } catch {
      return { ok: false as const, error: "Invalid URL." };
    }
    if (!ALLOWED_HOSTS.has(parsed.hostname)) {
      return { ok: false as const, error: "Only ncert.nic.in chapter PDFs are allowed." };
    }

    let res: Response;
    try {
      res = await fetch(parsed.toString(), {
        headers: {
          // Some NCERT pages 403 on bare requests
          "User-Agent":
            "Mozilla/5.0 (compatible; Noetrix/1.0; +https://noetrix.app)",
          Accept: "application/pdf,*/*",
        },
      });
    } catch (e) {
      console.error("NCERT fetch failed:", e);
      return { ok: false as const, error: "Could not reach NCERT. Please try again." };
    }

    if (!res.ok) {
      return { ok: false as const, error: `NCERT returned ${res.status}. The chapter may be unavailable.` };
    }

    const buf = await res.arrayBuffer();
    // Convert to base64 in chunks to avoid call-stack overflow on large PDFs.
    const bytes = new Uint8Array(buf);
    let binary = "";
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK) as unknown as number[]);
    }
    const base64 = btoa(binary);
    return { ok: true as const, base64, size: bytes.length };
  });
