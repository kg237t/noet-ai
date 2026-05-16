# Noetrix v2 — Implementation Plan

This is a large scope. I'll ship it in 4 phases so you can review each before moving on. Phase 1 unblocks the broken pieces; phases 2–4 layer in monetization and admin tooling.

## Phase 1 — Reliability & Library expansion
**Goal:** fix the 525 error, fix saved notes not opening, expand the NCERT manifest.

- NCERT fetch hardening (`src/lib/ncert.functions.ts`):
  - Retry with exponential backoff (3 attempts: 0ms, 600ms, 1800ms).
  - 20s timeout via `AbortController`.
  - Realistic browser-like headers (UA, Accept, Accept-Language, Referer) — the 525 is Cloudflare at ncert.nic.in rejecting our UA.
  - On final failure, fall back to a public mirror (`ncertbooks.guru` or archive.org) if reachable.
  - Friendly error strings, never raw status codes.
  - Cache fetched PDFs in a new `ncert_pdf_cache` table (base64 + sha256) so repeat fetches are instant and survive NCERT outages.
- Saved notes opening: audit `_authenticated/library.$id.tsx` — the StudyView receives `notes` but no PDF; rewire to render directly from JSON (no PDF re-fetch needed) and fix the meta passthrough.
- Library expansion (`src/data/ncert.ts`): add Class 9 (all subjects), full Class 10, Class 11 & 12 across Science/Commerce/Humanities (Physics, Chem, Bio, Math, Accountancy, Business Studies, Economics, History, Geography, Pol Sci, Psychology, Sociology, English). Driven by the same `NCERT_LIBRARY` shape so admin can extend later.

## Phase 2 — Auth profile + usage limits
**Goal:** capture name/email/mobile, enforce free-tier quotas.

- Migration: `profiles` table (`user_id`, `full_name`, `email`, `mobile`, `plan` enum free/premium, `premium_expires_at`, `notes_used_this_month`, `papers_used_this_month`, `usage_reset_at`). Trigger on signup creates row. Unique constraint on `mobile` to reduce multi-account abuse.
- Onboarding modal on first login: collect name + mobile (email comes from Google).
- Guest gate: localStorage counter — 1 free generation, then prompt sign-in.
- Server-side quota enforcement in `generateStudyNotes` and the new paper generator: read profile, increment counter, reject when over (5 notes / 10 papers per month for free; 30 / 50 for premium). Monthly reset via timestamp check.

## Phase 3 — Payments, activation codes, question paper generator
**Goal:** monetize and ship the dedicated paper generator.

- Tables: `payment_requests` (user_id, full_name, mobile, email, upi_txn_id, screenshot_url, status, created_at, reviewed_at, reviewer_id, activation_code_id), `activation_codes` (code, plan, status unused/used, used_by, expires_at). Storage bucket `payment-screenshots` (private, owner-only read).
- `/upgrade` route: shows your UPI ID `9990960509@upi`, holder name "Kartik Gautam", QR image, and a form (full name, mobile, email, UPI txn id, screenshot upload). Submits a `payment_requests` row.
- `/activate` route: input box, server fn validates code, flips profile to premium, marks code used.
- SMS/email delivery: I'll wire the email side via Resend (needs you to add the secret). SMS needs a provider — recommend skipping or using a Twilio connector later; for now activation codes are visible to admin who can paste them to the user.
- Question Paper Generator (`/papers`): class → subject → 1–10 chapters multi-select → "Generate". Server fn fetches the selected chapter PDFs (cached), prompts Gemini with a board-style template (sections A/B/C/D/E, marks distribution, time, max marks) and — for Class 10/12 — explicitly instructs the model to weight previous-board-exam patterns. Output is structured JSON rendered as an exam-paper UI with print/PDF export.

## Phase 4 — Admin dashboard + polish
**Goal:** admin panel, security hardening, UI polish.

- `user_roles` table + `has_role()` security-definer function (per Lovable's required pattern; no role columns on profiles).
- `/admin` routes guarded by `has_role(uid, 'admin')`:
  - Users list, plan + usage at a glance.
  - Payment requests queue (approve/reject; approve auto-generates an activation code and surfaces it).
  - Activation code manager.
  - NCERT manifest editor (CRUD on `classes`, `subjects`, `chapters` tables — migrating away from the hardcoded `src/data/ncert.ts`).
  - Usage analytics.
- Toasts, skeletons, better error boundaries, mobile audit pass.
- Server-side validation on every form (Zod), file-type/size validation on screenshot upload, hashed activation codes, no admin checks in client localStorage.

## Things I need from you
1. **Confirm the phased approach** — or tell me to do it all in one mega-batch (slower, riskier).
2. **SMS delivery**: skip for now (admin shares code manually) or add Twilio later?
3. **Email delivery**: OK to wire Resend? You'll need to add a `RESEND_API_KEY` secret when prompted.
4. **The Gemini API key you pasted earlier is compromised** — rotate it in Google AI Studio and I'll prompt for the new value. I'll keep using the server-side `GEMINI_API_KEY` secret you already set.
5. **Admin email**: which email address should I seed as the first admin?

## Out of scope (call out if you want these in)
- Real SMS gateway integration (needs paid Twilio/MSG91 account).
- Automated payment verification (Razorpay/Stripe) — you asked for manual UPI flow, so I'm not adding a gateway.
- OCR for scanned NCERT chapters.

Reply "go phase 1" (or all) and answer the 5 questions and I'll start.
