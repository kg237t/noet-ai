# Noetrix Schools — AI Assessment & Class Management Platform

## What's already done this turn
- Library: "New note" button + Notes/Paper/Doc type badges.
- Question Papers: "Save to library" button.
- Mobile nav: Partners link added.
- Admin: Partners management tab (add / show-hide / delete).
- Cache tuning (metadata-based reuse + lazy key-points/summary) was completed in the previous turn.

## Why this needs phasing
The school system is a full SaaS product: 4 role dashboards, ~18 related tables, strict per-school data isolation, AI paper/quiz generation, online test-taking, auto + AI-assisted evaluation, and analytics. Building it all in one pass would be unstable and untestable. I'll ship it in verifiable phases, each usable on its own.

## Roles & tenancy model
- `super_admin` (you) — creates/suspends schools, platform analytics. No public school signup.
- `school_admin` — manages teachers, classes, sections, sessions.
- `teacher` — classes, papers, quizzes, assessments, evaluation.
- `student` — joins via class code, takes quizzes/tests, sees results.
- Every domain row carries `institution_id`. RLS enforces isolation via a `same_institution(uuid)` security-definer helper so School A can never read School B.

## Phase 1 — Foundation (DB + Super Admin)
Tables: `institutions`, `institution_members` (role + institution_id per user), `teacher_invite_codes`, `class_join_codes` placeholder.
- Extend `app_role` enum with `super_admin`, `school_admin`, `teacher`, `student`.
- `same_institution()` + `current_institution()` security-definer functions.
- RLS on every table scoped to institution.
- Super Admin dashboard at `/admin/schools`: add/edit/suspend/delete school, generate school code, create school-admin account, view per-school counts.

## Phase 2 — School Admin & onboarding
- `classes`, `sections`, `subjects`, `academic_sessions`.
- Teacher invite-code flow (generate, expiry, one/multi-use, revoke, track).
- Class join-code flow + automatic student ID `NXT-SCHOOL-CLASS-ROLL`.
- School Admin dashboard: teachers, classes, assign teachers to subjects.

## Phase 3 — Teacher tools & AI generation
- `ai_generated_papers`, `question_bank`, `quizzes`.
- AI paper generator (board/difficulty/marks/question types: MCQ, FITB, T/F, Assertion-Reason, Match, Short/Long, HOTS, Case-study, Competency) via Lovable AI (GEMINI_API_KEY already set).
- Question bank with filters; save/reuse questions; export PDF; assign.

## Phase 4 — Assessments, quizzes & evaluation
- `assessments`, `assessment_attempts`, `quiz_attempts`, `results`.
- Scheduling, time/attempt limits, online attempt + resume.
- Auto-evaluation for objective; AI-suggested marks/feedback for subjective with teacher override.

## Phase 5 — Analytics & AI insights
- `performance_reports` + aggregation queries.
- Student / Teacher / Principal analytics with charts (recharts).
- AI insights engine ("23 students struggle with Trigonometry", trend deltas).

## Technical notes
- All server logic via `createServerFn` (no edge functions).
- AI calls server-side using `GEMINI_API_KEY`.
- Existing consumer app (NCERT notes, papers, library, partners) stays intact; school features live under new routes (`/schools/*`, `/teacher/*`, `/student/*`).

## Decision needed before Phase 1
1. Should the consumer NCERT app and the school platform share one login, or have a separate `/schools` entry?
2. Confirm your account (kartikgautam626@gmail.com) becomes the single `super_admin`.

Reply to approve and I'll start Phase 1 (database + Super Admin dashboard).