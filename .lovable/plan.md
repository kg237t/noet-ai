# Migrate Noetrix off Lovable to your own Supabase + Vercel

Goal: run the exact same app on your own Supabase project and deploy it to Vercel, with Google sign-in handled by your own Google OAuth credentials — no Lovable services in the runtime path.

## What currently ties the app to Lovable

1. Database/auth/storage run on the Lovable-managed Supabase backend.
2. Google sign-in goes through the Lovable auth broker (`@lovable.dev/cloud-auth-js`).
3. Build config comes from the `@lovable.dev/vite-tanstack-config` preset, which targets Cloudflare Workers (`wrangler.jsonc`).
4. Transactional email (activation codes) is sent through the Lovable connector gateway using `LOVABLE_API_KEY`.
5. The AI helper falls back to the Lovable AI Gateway when your Gemini keys fail.
6. One hardcoded `noetrix.lovable.app` link inside an activation email.

## What you get

- `db/schema.sql` — one consolidated file with every enum, table, GRANT, RLS policy, function, trigger and storage bucket, ready to paste into the Supabase SQL editor.
- `db/data/*.csv` — a CSV export per table (achievements, partners, profiles, saved_notes, classes, tests, submissions, quizzes, caches, etc.) plus a documented import order that respects foreign keys.
- `db/import.sql` — the `\copy`/import statements matching those CSVs.
- A Vercel-ready build (own `vite.config.ts`, `vercel.json`, Node/serverless target instead of Cloudflare Workers).
- Native Supabase Google OAuth replacing the Lovable broker.
- Direct Resend API for email, Gemini-only AI path (Lovable gateway fallback removed).
- `.env.example` + a step-by-step runbook (`MIGRATION.md`) covering Supabase project creation, Google Cloud OAuth setup, SQL execution, data import, auth user migration, Vercel env vars and deploy.

## Steps

### 1. Export schema and data
Concatenate the 13 existing migrations into a single idempotent `db/schema.sql`, verified against the live schema (enums `app_role`, `plan_tier`, `code_status`, `payment_status`; 23 tables; the `has_role` / `is_class_*` / `is_institution_*` / `is_test_*` / `redeem_activation_code` / `handle_new_user` / `set_updated_at` functions; all triggers; the `payment-screenshots` storage bucket and its policies).
Export every table to CSV under `db/data/` and write `db/import.sql` with the correct dependency order.

Note on auth: `auth.users` rows cannot be moved with plain SQL. Google users simply sign in again on the new project and the `handle_new_user` trigger recreates their profile. If you want existing rows (saved notes, XP, classes) to reattach to those accounts, the runbook includes a remap script that matches by email and rewrites `user_id`s after users first sign in. Email/password users must reset their password on the new project.

### 2. Swap Google auth to your own OAuth app
Replace `lovable.auth.signInWithOAuth("google", …)` in `src/routes/login.tsx` with `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${origin}/auth/callback` } })`, add a public `/auth/callback` route that waits for the session then redirects, and delete `src/integrations/lovable/`. Runbook covers creating the Google Cloud OAuth client, authorized origins/redirect URIs (`https://<project-ref>.supabase.co/auth/v1/callback`) and pasting client ID/secret into Supabase Auth.

### 3. De-Lovable the build
Replace the preset `vite.config.ts` with an explicit config (tanstackStart + react + tailwind + tsconfigPaths, Node/Vercel target), remove `@lovable.dev/vite-tanstack-config`, `@lovable.dev/cloud-auth-js`, `@cloudflare/vite-plugin` and `wrangler.jsonc`, and add `vercel.json`. Keep every route, server function and component unchanged.

### 4. Remove remaining Lovable runtime calls
- `src/lib/email.server.ts` → call `https://api.resend.com/emails` directly with your `RESEND_API_KEY`.
- `src/lib/gemini.server.ts` → drop the Lovable AI Gateway fallback; keep the multi-key + model-ladder rotation across your 6 Gemini keys.
- `src/lib/admin.functions.ts` → use an `APP_URL` env var instead of the hardcoded `noetrix.lovable.app` link.

### 5. Env + docs
`.env.example` with `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY` (+1..5), `RESEND_API_KEY`, `APP_URL`. `MIGRATION.md` gives the ordered runbook: create Supabase project → run `db/schema.sql` → create storage bucket → import CSVs → configure Google provider → set Vercel env vars → deploy → verify (sign-in, note generation, library, daily quiz, admin portal, payments).

## Trade-off to note

After this migration the app no longer runs on Lovable Cloud, so the Lovable preview/publish flow will stop working for backend-dependent features unless you also point the preview at your new Supabase project via env vars. Development continues normally against your own Supabase.
