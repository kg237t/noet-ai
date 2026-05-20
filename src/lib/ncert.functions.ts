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
const MAX_ATTEMPTS = 6;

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

function looksLikePdf(bytes: Uint8Array) {
  const header = new TextDecoder().decode(bytes.slice(0, 24));
  return header.includes("%PDF");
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
  const delays = [0, 700, 1600, 3200, 5000, 8000];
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

function normalizeUrlForMatch(value: string) {
  try {
    const u = new URL(value);
    return `${u.hostname.toLowerCase()}${u.pathname.toLowerCase()}`;
  } catch {
    return value.toLowerCase();
  }
}

function sameCanonicalPdf(a: URL, b: string) {
  return normalizeUrlForMatch(a.toString()) === normalizeUrlForMatch(b);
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
    let lastErr = `We couldn't reach the exact NCERT chapter after ${MAX_ATTEMPTS} tries. Please retry shortly.`;
    for (const candidate of candidates) {
      try {
        const res = await fetchWithRetry(candidate);
        if (!res.ok) {
          lastErr =
            res.status === 404
              ? "This exact chapter PDF is not available at NCERT right now. Please retry later."
              : `NCERT is temporarily unavailable. Tried ${MAX_ATTEMPTS} times — please retry shortly.`;
          continue;
        }
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        if (!looksLikePdf(bytes)) {
          lastErr = "NCERT returned a non-PDF response for this exact chapter. Please retry shortly.";
          continue;
        }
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

    // 4. Last-resort: use only the exact canonical PDF URL from cache.
    // Never return a same-filename / nearby chapter fallback because that can
    // generate notes for the wrong chapter.
    try {
      const { data: exactRows } = await supabaseAdmin
        .from("ncert_pdf_cache")
        .select("pdf_base64,size_bytes,url")
        .eq("url", parsed.toString())
        .limit(1);
      const exact = (exactRows ?? []).find((row) => sameCanonicalPdf(parsed, row.url));
      if (exact?.pdf_base64) {
        return {
          ok: true as const,
          base64: exact.pdf_base64,
          size: exact.size_bytes,
          cached: true,
        };
      }
    } catch (e) {
      console.warn("ncert exact-cache fallback failed", e);
    }

    return { ok: false as const, error: lastErr };
  });
