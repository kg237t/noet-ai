-- Noetrix data import
-- Run AFTER db/schema.sql, from the db/ directory with the Supabase CLI or psql:
--   psql "postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres" -f import.sql
-- (\copy is a psql client command — it reads the CSVs from your machine.)
--
-- Order matters: parents before children.
-- NOTE: rows referencing auth.users (profiles, user_roles, saved_notes, self_attempts,
-- xp_events, ...) will FAIL until the matching auth users exist in the new project.
-- See MIGRATION.md, "Moving user accounts", for the two supported approaches.

BEGIN;

-- 1. Reference / standalone data (no auth dependency)
\copy public.achievements       FROM 'data/achievements.csv'       WITH CSV HEADER
\copy public.partners           FROM 'data/partners.csv'           WITH CSV HEADER
\copy public.daily_quizzes      FROM 'data/daily_quizzes.csv'      WITH CSV HEADER
\copy public.cached_notes       FROM 'data/cached_notes.csv'       WITH CSV HEADER
\copy public.institutions       FROM 'data/institutions.csv'       WITH CSV HEADER

-- 2. User-scoped data (requires auth.users rows to exist first)
\copy public.profiles           FROM 'data/profiles.csv'           WITH CSV HEADER
\copy public.user_roles         FROM 'data/user_roles.csv'         WITH CSV HEADER
\copy public.teachers           FROM 'data/teachers.csv'           WITH CSV HEADER
\copy public.institution_members FROM 'data/institution_members.csv' WITH CSV HEADER
\copy public.classes            FROM 'data/classes.csv'            WITH CSV HEADER
\copy public.class_members      FROM 'data/class_members.csv'      WITH CSV HEADER
\copy public.tests              FROM 'data/tests.csv'              WITH CSV HEADER
\copy public.test_questions     FROM 'data/test_questions.csv'     WITH CSV HEADER
\copy public.test_submissions   FROM 'data/test_submissions.csv'   WITH CSV HEADER
\copy public.saved_notes        FROM 'data/saved_notes.csv'        WITH CSV HEADER
\copy public.self_attempts      FROM 'data/self_attempts.csv'      WITH CSV HEADER
\copy public.daily_quiz_attempts FROM 'data/daily_quiz_attempts.csv' WITH CSV HEADER
\copy public.xp_events          FROM 'data/xp_events.csv'          WITH CSV HEADER
\copy public.user_achievements  FROM 'data/user_achievements.csv'  WITH CSV HEADER
\copy public.activation_codes   FROM 'data/activation_codes.csv'   WITH CSV HEADER
\copy public.payment_requests   FROM 'data/payment_requests.csv'   WITH CSV HEADER

COMMIT;

-- Not exported on purpose:
--   public.ncert_pdf_cache — regenerable cache of downloaded NCERT PDFs (~145 MB).
--   It refills automatically the first time each chapter is opened.
