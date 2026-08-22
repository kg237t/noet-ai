# Moving Noetrix to your own Supabase + Vercel

This is the complete runbook. Follow it top to bottom; each step is independent of Lovable.

Files in this repo you'll use:

| File | Purpose |
| --- | --- |
| `db/schema.sql` | Every enum, table, GRANT, RLS policy, function, trigger and storage bucket |
| `db/data/*.csv` | One CSV per table, exported from the current database |
| `db/import.sql` | `\copy` statements in foreign-key-safe order |
| `.env.example` | Every environment variable the app reads |
| `vite.config.vercel.ts` | Lovable-free Vite config targeting Vercel |
| `vercel.json` | Vercel build settings |

---

## 1. Create your Supabase project

1. supabase.com → New project. Pick a region close to your users. Save the database password — you need it for the data import.
2. Project Settings → API. Copy:
   - Project URL → `SUPABASE_URL` / `VITE_SUPABASE_URL`
   - `anon` / publishable key → `SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (server only, never in the browser)

## 2. Create the schema

SQL Editor → New query → paste the whole of `db/schema.sql` → Run.

It creates:

- enums `app_role`, `plan_tier`, `code_status`, `payment_status`
- 22 tables in `public` with GRANTs, RLS enabled and all policies
- functions `handle_new_user`, `has_role`, `is_teacher`, `is_class_member`, `is_class_teacher`, `is_test_member`, `is_test_teacher`, `is_institution_member`, `is_institution_admin`, `is_super_admin`, `redeem_activation_code`, `set_updated_at`
- the `updated_at` triggers and the `on_auth_user_created` trigger on `auth.users`
- the private `payment-screenshots` storage bucket and its policies

Verify:

```sql
select count(*) from information_schema.tables where table_schema='public';        -- 22
select count(*) from pg_policies where schemaname='public';                        -- > 40
select tablename from pg_tables where schemaname='public' and rowsecurity is false; -- 0 rows
```

If the storage bucket didn't get created (some projects block inserts into `storage.buckets` from the SQL editor), create it manually: Storage → New bucket → name `payment-screenshots`, **not** public.

## 3. Change the admin email

`handle_new_user` and `src/lib/user.server.ts` grant the `admin` role and the `unlimited` plan to `kartikgautam626@gmail.com`. If you want a different owner account, search-and-replace that address in `db/schema.sql` (before running it), `src/lib/user.server.ts` and `src/lib/user.functions.ts`.

## 4. Moving user accounts

`auth.users` cannot be copied with plain SQL, so pick one of these:

**Option A — fresh start (simplest).** Import only the non-user tables (`achievements`, `partners`, `daily_quizzes`, `cached_notes`, `institutions`). Everyone signs in with Google again; the `handle_new_user` trigger recreates their profile. Old notes/XP are not carried over.

**Option B — keep existing content.** Import everything, but create the auth users first so the foreign keys resolve. For each user in `db/data/profiles.csv`, create the auth user with the **same UUID** using the Admin API from your machine:

```bash
# needs: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY of the NEW project
python3 - <<'PY'
import csv, json, os, urllib.request
url = os.environ["SUPABASE_URL"] + "/auth/v1/admin/users"
key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
for row in csv.DictReader(open("db/data/profiles.csv")):
    if not row["email"]:
        continue
    body = json.dumps({
        "id": row["user_id"],            # preserve the UUID so all FKs still match
        "email": row["email"],
        "email_confirm": True,
        "user_metadata": {"full_name": row["full_name"]},
    }).encode()
    req = urllib.request.Request(url, body, {
        "Content-Type": "application/json", "apikey": key,
        "Authorization": "Bearer " + key})
    try:
        urllib.request.urlopen(req); print("ok", row["email"])
    except Exception as e:
        print("skip", row["email"], e)
PY
```

Users created this way have no password: they sign in with Google (same email → same account) or use "forgot password" to set one. Because the UUIDs are preserved, every saved note, class, test and XP row reattaches automatically.

## 5. Import the data

From the repo root, with the Supabase CLI's psql or plain psql:

```bash
cd db
psql "postgresql://postgres:<db-password>@db.<project-ref>.supabase.co:5432/postgres" -f import.sql
```

If you chose Option A, delete the "user-scoped data" block from `import.sql` first.

`ncert_pdf_cache` is deliberately not exported (~145 MB of cached PDF blobs). It refills itself the first time each chapter is opened.

## 6. Your own Google sign-in

1. Google Cloud Console → APIs & Services → OAuth consent screen → configure (External, add your app name and support email).
2. Credentials → Create credentials → OAuth client ID → Web application.
   - Authorized JavaScript origins: `https://your-domain.com` and `http://localhost:8080`
   - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
3. Supabase → Authentication → Providers → Google → enable, paste the Client ID and Client Secret.
4. Supabase → Authentication → URL Configuration:
   - Site URL: `https://your-domain.com`
   - Redirect URLs: `https://your-domain.com/auth/callback`, `http://localhost:8080/auth/callback`

The app already calls `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: origin + "/auth/callback" } })` and the `/auth/callback` route waits for the session before redirecting home. No Lovable broker involved.

## 7. Drop the remaining Lovable packages

```bash
mv vite.config.vercel.ts vite.config.ts
rm -f wrangler.jsonc
npm remove @lovable.dev/vite-tanstack-config @cloudflare/vite-plugin
npm install
npm run build
```

`@lovable.dev/cloud-auth-js` and `src/integrations/lovable/` are already gone. Keep `vite.config.ts` as-is while you still develop inside Lovable — do the swap in the copy of the repo you push to GitHub/Vercel.

The three Lovable-managed Supabase files (`src/integrations/supabase/client.ts`, `client.server.ts`, `auth-middleware.ts`) already read plain environment variables (`VITE_SUPABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, …), so they work unchanged against your own project.

## 8. Deploy to Vercel

1. Push the repo to GitHub, then Vercel → New Project → import it.
2. Framework preset: Other. Build command `npm run build`, output directory `.vercel/output` (already in `vercel.json`).
3. Environment variables — add every entry from `.env.example` for Production **and** Preview:
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`,
   `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `APP_URL`, `GEMINI_API_KEY`, `GEMINI_API_KEY_1..5`, `RESEND_API_KEY`, `EMAIL_FROM`.
4. Deploy, then add your custom domain and update `APP_URL`, the Supabase Site URL and the Google origins to match.

## 9. Email

`src/lib/email.server.ts` now calls `https://api.resend.com/emails` directly. Verify your sending domain in Resend and set `EMAIL_FROM` to an address on it (the default `onboarding@resend.dev` only delivers to your own Resend account address).

## 10. AI keys

`src/lib/gemini.server.ts` rotates across `GEMINI_API_KEY` and `GEMINI_API_KEY_1..5`, and escalates `gemini-2.5-flash-lite → gemini-2.0-flash → gemini-2.5-pro` on rate limits. The Lovable AI Gateway fallback is removed, so at least one Gemini key must be set or note/quiz/paper generation returns "AI is not configured".

## 11. Post-deploy checklist

- [ ] Google sign-in creates a row in `profiles` and `user_roles`
- [ ] NCERT chapter → notes generation works (Concise / Standard / Deep)
- [ ] Library: create, open, autosave a note
- [ ] Daily quiz loads for your class level
- [ ] Question paper generation, editing and AI suggestions
- [ ] Teacher: create class, share code, assign test; student: submit and get AI review
- [ ] Payments: upload screenshot (storage bucket), admin approves, activation email arrives
- [ ] Admin portal at `/admin` for the owner account
