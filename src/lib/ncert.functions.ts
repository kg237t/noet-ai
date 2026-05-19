import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHash } from "crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Server-side proxy for fetching NCERT chapter PDFs.
// - Allow-listed hosts (no open proxy)
// - Retries with exponential backoff (handles intermittent 525 / Cloudflare hiccups)
// - 20s per-attempt timeout
// - Browser-like headers (ncert.nic.in 525s on bare requests)
// - Database cache so we don't refetch and we survive NCERT downtime
// - Mirror fallback for chapters NCERT serves unreliably

const InputSchema = z.object({ url: z.string().url() });

const ALLOWED_HOSTS = new Set([
  "ncert.nic.in",
  "www.ncert.nic.in",
  "ncertbooks.guru",
  "www.ncertbooks.guru",
]);

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

function sha(s: string) {
  return createHash("sha256").update(s).digest("hex");
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(
      null,
      bytes.subarray(i, i + CHUNK) as unknown as number[],
    );
  }
  return btoa(binary);
}

async function fetchOnce(url: string, timeoutMs = 20_000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: ctrl.signal,
      headers: {
        "User-Agent": UA,
        Accept:
          "application/pdf,application/octet-stream;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-IN,en;q=0.9",
        Referer: "https://ncert.nic.in/textbook.php",
        "Cache-Control": "no-cache",
      },
      redirect: "follow",
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWithRetry(url: string): Promise<Response> {
  const delays = [0, 600, 1800]; // 3 attempts
  let last: unknown;
  for (let i = 0; i < delays.length; i++) {
    if (delays[i]) await new Promise((r) => setTimeout(r, delays[i]));
    try {
      const res = await fetchOnce(url);
      // Retry on 5xx + 429; succeed on 2xx; fail-fast on 4xx
      if (res.ok) return res;
      if (res.status >= 500 || res.status === 429) {
        last = new Error(`upstream ${res.status}`);
        continue;
      }
      return res; // 4xx — don't retry
    } catch (e) {
      last = e;
    }
  }
  throw last ?? new Error("network");
}

// Best-effort mirror: ncertbooks.guru hosts the same PDFs under a different path.
// Example: jesc101 -> /wp-content/uploads/2019/12/jesc101.pdf is variable, so
// we just try the simple PDF file name and rely on their search redirects.
function mirrorCandidates(originalUrl: URL): string[] {
  const file = originalUrl.pathname.split("/").pop() ?? "";
  if (!file.endsWith(".pdf")) return [];
  return [
    `https://ncertbooks.guru/wp-content/uploads/2022/01/${file}`,
    `https://ncertbooks.guru/wp-content/uploads/2021/06/${file}`,
  ];
}

export const fetchNcertPdf = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InputSchema.parse(input))
  .handler(async ({ data }) => {
    let parsed: URL;
    try {
      parsed = new URL(data.url);
    } catch {
      return { ok: false as const, error: "That chapter link looks invalid." };
    }
    if (!ALLOWED_HOSTS.has(parsed.hostname)) {
      return {
        ok: false as const,
        error: "Only NCERT chapter PDFs can be fetched.",
      };
    }

    const urlHash = sha(parsed.toString());

    // 1. Cache hit
    try {
      const { data: cached } = await supabaseAdmin
        .from("ncert_pdf_cache")
        .select("pdf_base64,size_bytes")
        .eq("url_hash", urlHash)
        .maybeSingle();
      if (cached?.pdf_base64) {
        return {
          ok: true as const,
          base64: cached.pdf_base64,
          size: cached.size_bytes,
          cached: true,
        };
      }
    } catch (e) {
      console.warn("ncert cache read failed", e);
    }

    // 2. Live fetch with retries, then mirror fallback
    const candidates = [parsed.toString(), ...mirrorCandidates(parsed)];
    let lastErr = "We couldn't reach NCERT just now. Please try again in a moment.";
    for (const candidate of candidates) {
      try {
        const res = await fetchWithRetry(candidate);
        if (!res.ok) {
          lastErr =
            res.status === 404
              ? "This chapter isn't available on NCERT right now."
              : "NCERT is temporarily unavailable. We'll keep trying — please retry shortly.";
          continue;
        }
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        const base64 = bytesToBase64(bytes);

        // 3. Populate cache (best-effort)
        try {
          await supabaseAdmin.from("ncert_pdf_cache").upsert(
            {
              url_hash: urlHash,
              url: parsed.toString(),
              pdf_base64: base64,
              size_bytes: bytes.length,
            },
            { onConflict: "url_hash" },
          );
        } catch (e) {
          console.warn("ncert cache write failed", e);
        }

        return { ok: true as const, base64, size: bytes.length, cached: false };
      } catch (e) {
        console.error("ncert fetch attempt failed:", candidate, e);
        lastErr = "We couldn't reach NCERT just now. Please try again in a moment.";
      }
    }

    // 4. Last-resort: look for ANY cached PDF whose source URL ends with the
    // same filename (e.g. jesc101.pdf). This covers mirror URLs already cached.
    try {
      const filename = parsed.pathname.split("/").pop();
      if (filename && filename.endsWith(".pdf")) {
        const { data: alt } = await supabaseAdmin
          .from("ncert_pdf_cache")
          .select("pdf_base64,size_bytes,url")
          .like("url", `%${filename}`)
          .limit(1)
          .maybeSingle();
        if (alt?.pdf_base64) {
          return {
            ok: true as const,
            base64: alt.pdf_base64,
            size: alt.size_bytes,
            cached: true,
          };
        }
      }
    } catch (e) {
      console.warn("ncert filename-cache fallback failed", e);
    }

    return { ok: false as const, error: lastErr };
  });
