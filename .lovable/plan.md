# Noetrix Platform — Reliability, Pricing & Quota Fix

## 1. Library notes not opening

- Symptom: `/library/$id` shows "Loading…" forever (likely SSR/auth race or runtime error #419 from session replay).
- Fix:
  - Gate `_authenticated/library.$id.tsx` with `useServerFn` + `useQuery` (currently calling `getNote` directly during render — fails on SSR/prerender and silently swallows errors).
  - Add proper error state with retry button.
  - Verify `getNote` returns full `notes` JSONB and parses correctly.

## 2. Token waste on re-generated notes

- Already have `cached_notes` table keyed by `content_hash`. Audit `notes.functions.ts`:
  - Ensure hash is computed BEFORE calling Gemini.
  - Cache hit → return immediately, do NOT consume quota.
  - Cache miss → generate, store, then consume quota.
- Same pattern for `papers.functions.ts` (papers currently re-generate every time).

2.5 

The changes made recenlty are not visble to everyone and only old update is visible. correct it

## 3. "Latest Updates" not loading

- Investigate the home-page "Latest Updates" widget (likely fetching saved_notes for logged-in user or a public feed). Fix the server fn + add retry/fallback. Show "No recent activity" instead of spinner on empty.

## 4. Premium pricing ₹199 → ₹79

- Update everywhere: `upgrade.tsx` UPI page, `payment_requests.amount_inr` default, admin display, email templates, landing page pricing card.

## 5. Quotas

- Already 5 notes / 10 papers free. Change premium from 30/50 → **35/50**. Update `user.functions.ts` constants. Server-side enforcement already in place via `consumeQuota`.

## 6. PYQ-heavy question papers

- Update `papers.functions.ts` Gemini prompt: instruct model to prioritize Previous Year Questions (CBSE board PYQs from last 5–10 years) for each section, mark them with `[PYQ YYYY]` tags.

## 7. "Couldn't Generate" errors

- Wrap Gemini calls in retry-with-backoff (3 attempts, exponential).
- Catch timeout/rate-limit/invalid-JSON separately, return friendly messages.
- Log to console for monitoring.
- Do NOT consume quota on failure.

## 8. NCERT cloud storage (pre-seed)

- Add `ncert_pdf_cache` warmup: on first successful fetch, content is persisted (already implemented). Add an admin action button "Pre-cache all NCERT chapters" in admin dashboard that walks `src/data/ncert.ts` URLs and pre-populates the cache in background.
- Keep existing retry + mirror fallback.

## 9. Admin portal not loading

- Investigate `_authenticated/admin.tsx` — `amIAdmin` check runs in useEffect without proper auth-hydration gate. Fix:
  - Use `useQuery` + Suspense pattern, or wait for session before calling.
  - Surface errors instead of infinite "Loading…".
  - Verify `has_role` RPC works with current bearer token.

## 10. Simpler activation

- Combine `/activate` and `/upgrade` flows: after payment approval, auto-redeem code by emailing a one-click activation link `/activate?code=XXX` that auto-submits.
- Add code auto-fill from URL param + auto-submit on `/activate`.

## 11. General

- Add error boundary to root layout (catches React #419 hydration mismatch which is the current console error).
- Add Skeleton loading states on library, papers, admin tabs.

## Files to touch

- `src/lib/notes.functions.ts` (cache-before-quota, retry)
- `src/lib/papers.functions.ts` (PYQ prompt, cache, retry)
- `src/lib/user.functions.ts` (PREMIUM_NOTES_LIMIT = 35)
- `src/lib/payments.functions.ts` (₹79 default)
- `src/lib/admin.functions.ts` (pre-cache NCERT action)
- `src/routes/_authenticated/library.$id.tsx` (proper query + error UI)
- `src/routes/_authenticated/admin.tsx` (fix loading gate)
- `src/routes/_authenticated/upgrade.tsx` (₹79 + cleaner UI)
- `src/routes/_authenticated/activate.tsx` (auto-fill from `?code=`)
- `src/routes/index.tsx` (Latest Updates fix, ₹79 pricing)
- `src/routes/__root.tsx` (error boundary)
- Migration: update `payment_requests.amount_inr` default to 79.

## What I won't touch

- NCERT data file (already expanded last turn).
- Auth/login UI (working).
- Database schema beyond the amount default change.

Approve to proceed.