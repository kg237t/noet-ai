-- Noetrix consolidated schema (generated from supabase/migrations)
-- Run this in the Supabase SQL editor of your NEW project, top to bottom.

-- ============================================================
-- source: 20260515124927_12cce957-46b0-4abf-abef-13c10a57f163.sql
-- ============================================================
-- Cached AI responses, shared across users (keyed by content hash + kind)
CREATE TABLE public.cached_notes (
  content_hash text NOT NULL,
  kind text NOT NULL DEFAULT 'study_notes',
  notes jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (content_hash, kind)
);

ALTER TABLE public.cached_notes ENABLE ROW LEVEL SECURITY;

-- Anyone (logged in or not) can read cache; writes only via service role
CREATE POLICY "Cached notes are readable by everyone"
  ON public.cached_notes FOR SELECT
  USING (true);

-- Per-user saved notes library
CREATE TABLE public.saved_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  source text NOT NULL CHECK (source IN ('upload','ncert')),
  class_level text NOT NULL,
  subject text NOT NULL,
  content_hash text,
  notes jsonb NOT NULL,
  exam_questions jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_saved_notes_user ON public.saved_notes(user_id, created_at DESC);

ALTER TABLE public.saved_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own saved notes"
  ON public.saved_notes FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own saved notes"
  ON public.saved_notes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own saved notes"
  ON public.saved_notes FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own saved notes"
  ON public.saved_notes FOR DELETE
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_saved_notes_updated_at
  BEFORE UPDATE ON public.saved_notes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
-- ============================================================
-- source: 20260516051017_39fa40af-01e5-4e06-b25e-776eeff85203.sql
-- ============================================================

CREATE TABLE public.ncert_pdf_cache (
  url_hash text PRIMARY KEY,
  url text NOT NULL,
  pdf_base64 text NOT NULL,
  size_bytes integer NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ncert_pdf_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "NCERT cache readable by everyone"
ON public.ncert_pdf_cache FOR SELECT
USING (true);

-- ============================================================
-- source: 20260517093954_dcba2dc2-cae5-46e4-8b51-166129293a1d.sql
-- ============================================================

-- ============ ENUMS ============
CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TYPE public.plan_tier AS ENUM ('free', 'premium', 'unlimited');
CREATE TYPE public.code_status AS ENUM ('unused', 'used', 'revoked');
CREATE TYPE public.payment_status AS ENUM ('pending', 'approved', 'rejected');

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  mobile TEXT UNIQUE,
  plan public.plan_tier NOT NULL DEFAULT 'free',
  premium_expires_at TIMESTAMPTZ,
  notes_used_this_month INTEGER NOT NULL DEFAULT 0,
  papers_used_this_month INTEGER NOT NULL DEFAULT 0,
  usage_reset_at TIMESTAMPTZ NOT NULL DEFAULT date_trunc('month', now()) + interval '1 month',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ============ USER ROLES ============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'user',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- has_role security-definer
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

-- ============ ACTIVATION CODES ============
CREATE TABLE public.activation_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  plan public.plan_tier NOT NULL DEFAULT 'premium',
  duration_days INTEGER NOT NULL DEFAULT 30,
  status public.code_status NOT NULL DEFAULT 'unused',
  used_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.activation_codes ENABLE ROW LEVEL SECURITY;

-- ============ PAYMENT REQUESTS ============
CREATE TABLE public.payment_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  mobile TEXT NOT NULL,
  upi_txn_id TEXT NOT NULL,
  amount_inr INTEGER NOT NULL DEFAULT 199,
  screenshot_path TEXT,
  status public.payment_status NOT NULL DEFAULT 'pending',
  reviewer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  activation_code_id UUID REFERENCES public.activation_codes(id) ON DELETE SET NULL,
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;

-- ============ POLICIES ============
-- profiles
CREATE POLICY "Users view own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins view all profiles" ON public.profiles FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Admins update profiles" ON public.profiles FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- user_roles
CREATE POLICY "Users view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins view all roles" ON public.user_roles FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage roles" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- activation_codes
CREATE POLICY "Users view codes assigned to them" ON public.activation_codes FOR SELECT USING (used_by = auth.uid());
CREATE POLICY "Admins manage codes" ON public.activation_codes FOR ALL USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- payment_requests
CREATE POLICY "Users view own payment requests" ON public.payment_requests FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users create own payment requests" ON public.payment_requests FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins view all payment requests" ON public.payment_requests FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update payment requests" ON public.payment_requests FOR UPDATE USING (public.has_role(auth.uid(), 'admin'));

-- ============ TRIGGERS ============
CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER payment_requests_set_updated_at BEFORE UPDATE ON public.payment_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- handle_new_user trigger: create profile + default user role; promote known admin email
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, plan)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    NEW.email,
    CASE WHEN lower(NEW.email) = 'kartikgautam626@gmail.com' THEN 'unlimited'::public.plan_tier ELSE 'free'::public.plan_tier END
  )
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;

  IF lower(NEW.email) = 'kartikgautam626@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ REDEEM ACTIVATION CODE ============
CREATE OR REPLACE FUNCTION public.redeem_activation_code(_code TEXT)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user UUID := auth.uid();
  v_row public.activation_codes%ROWTYPE;
  v_expiry TIMESTAMPTZ;
BEGIN
  IF v_user IS NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'Not signed in'); END IF;

  SELECT * INTO v_row FROM public.activation_codes WHERE upper(code) = upper(_code) FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'Invalid code'); END IF;
  IF v_row.status <> 'unused' THEN RETURN jsonb_build_object('ok', false, 'error', 'Code already used'); END IF;
  IF v_row.expires_at IS NOT NULL AND v_row.expires_at < now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Code expired');
  END IF;

  v_expiry := now() + (v_row.duration_days || ' days')::interval;

  UPDATE public.activation_codes
    SET status = 'used', used_by = v_user, used_at = now()
    WHERE id = v_row.id;

  UPDATE public.profiles
    SET plan = v_row.plan,
        premium_expires_at = GREATEST(COALESCE(premium_expires_at, now()), v_expiry),
        notes_used_this_month = 0,
        papers_used_this_month = 0,
        updated_at = now()
    WHERE user_id = v_user;

  RETURN jsonb_build_object('ok', true, 'plan', v_row.plan, 'expires_at', v_expiry);
END;
$$;

-- ============ STORAGE BUCKET ============
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-screenshots', 'payment-screenshots', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users upload own payment screenshot" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'payment-screenshots' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users view own payment screenshot" ON storage.objects FOR SELECT
  USING (bucket_id = 'payment-screenshots' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Admins view all payment screenshots" ON storage.objects FOR SELECT
  USING (bucket_id = 'payment-screenshots' AND public.has_role(auth.uid(), 'admin'));

-- ============================================================
-- source: 20260517094015_583acbe1-829b-447a-a440-9b5f5059db55.sql
-- ============================================================

REVOKE ALL ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.redeem_activation_code(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_activation_code(TEXT) TO authenticated;

-- ============================================================
-- source: 20260518105616_1dcfa68a-5c0d-44df-9d56-19cca0eba56d.sql
-- ============================================================
-- Backfill admin role for the designated owner email
INSERT INTO public.user_roles (user_id, role)
SELECT p.user_id, 'admin'::public.app_role
FROM public.profiles p
WHERE lower(p.email) = 'kartikgautam626@gmail.com'
ON CONFLICT DO NOTHING;

-- Also ensure their plan is unlimited
UPDATE public.profiles
SET plan = 'unlimited'::public.plan_tier
WHERE lower(email) = 'kartikgautam626@gmail.com'
  AND plan <> 'unlimited';
-- ============================================================
-- source: 20260521075212_7821f954-5a12-474f-82af-302bdcd5a647.sql
-- ============================================================

ALTER TABLE public.cached_notes
  ADD COLUMN IF NOT EXISTS class_level TEXT,
  ADD COLUMN IF NOT EXISTS subject TEXT,
  ADD COLUMN IF NOT EXISTS chapter_title TEXT;

CREATE INDEX IF NOT EXISTS cached_notes_lookup_idx
  ON public.cached_notes (kind, class_level, subject, chapter_title);

-- ============================================================
-- source: 20260602101506_1e95ad88-5a9c-4a81-b9e0-b804b008db6b.sql
-- ============================================================
ALTER TABLE public.saved_notes
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'study';

CREATE TABLE IF NOT EXISTS public.partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  tagline text,
  description text,
  website_url text,
  logo_url text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.partners TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partners TO authenticated;
GRANT ALL ON public.partners TO service_role;

ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Partners are publicly readable"
  ON public.partners FOR SELECT
  USING (true);

CREATE POLICY "Admins manage partners"
  ON public.partners FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER partners_set_updated_at
  BEFORE UPDATE ON public.partners
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
-- ============================================================
-- source: 20260603055714_b54aaa56-0937-459e-a933-106b619452ac.sql
-- ============================================================
-- ============ Phase 1: Multi-tenant school foundation ============

-- 1. Institutions (schools)
CREATE TABLE public.institutions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'school',
  principal_name TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  city TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  plan TEXT NOT NULL DEFAULT 'standard',
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Institution members (role per user inside a school)
CREATE TABLE public.institution_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('school_admin','teacher','student')),
  full_name TEXT,
  email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (institution_id, user_id, role)
);

CREATE INDEX idx_institution_members_user ON public.institution_members(user_id);
CREATE INDEX idx_institution_members_inst ON public.institution_members(institution_id);

-- ============ Security-definer helpers ============
CREATE OR REPLACE FUNCTION public.is_super_admin(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_uid, 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_institution_member(_uid uuid, _inst uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.institution_members
    WHERE user_id = _uid AND institution_id = _inst
  );
$$;

CREATE OR REPLACE FUNCTION public.is_institution_admin(_uid uuid, _inst uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.institution_members
    WHERE user_id = _uid AND institution_id = _inst AND role = 'school_admin'
  );
$$;

-- ============ GRANTS ============
GRANT SELECT, INSERT, UPDATE, DELETE ON public.institutions TO authenticated;
GRANT ALL ON public.institutions TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.institution_members TO authenticated;
GRANT ALL ON public.institution_members TO service_role;

-- ============ RLS ============
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_members ENABLE ROW LEVEL SECURITY;

-- Institutions: super admin full control; members can view their own school
CREATE POLICY "Super admin manage institutions" ON public.institutions
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "Members view own institution" ON public.institutions
  FOR SELECT TO authenticated
  USING (public.is_institution_member(auth.uid(), id));

-- Members: super admin full control; school admin manages own school members;
-- users can view members of their own institution and their own row
CREATE POLICY "Super admin manage members" ON public.institution_members
  FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "School admin manage own members" ON public.institution_members
  FOR ALL TO authenticated
  USING (public.is_institution_admin(auth.uid(), institution_id))
  WITH CHECK (public.is_institution_admin(auth.uid(), institution_id));

CREATE POLICY "Members view same institution" ON public.institution_members
  FOR SELECT TO authenticated
  USING (public.is_institution_member(auth.uid(), institution_id));

-- Timestamp trigger
CREATE TRIGGER set_institutions_updated_at
  BEFORE UPDATE ON public.institutions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
-- ============================================================
-- source: 20260604074154_2f364bdf-86cc-4d04-8cc4-33792a82dc04.sql
-- ============================================================

-- ============ TEACHERS ============
CREATE TABLE public.teachers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  full_name TEXT,
  email TEXT,
  verified BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teachers TO authenticated;
GRANT ALL ON public.teachers TO service_role;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_teacher(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.teachers WHERE user_id = _uid);
$$;

CREATE POLICY "Teachers view own row" ON public.teachers
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR is_super_admin(auth.uid()));
CREATE POLICY "Users create own teacher row" ON public.teachers
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Teachers update own row" ON public.teachers
  FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Super admin manage teachers" ON public.teachers
  FOR ALL TO authenticated USING (is_super_admin(auth.uid())) WITH CHECK (is_super_admin(auth.uid()));

-- ============ CLASSES ============
CREATE TABLE public.classes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  subject TEXT,
  class_level TEXT,
  owner_id UUID NOT NULL,
  institution_id UUID,
  join_code TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classes TO authenticated;
GRANT ALL ON public.classes TO service_role;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_class_teacher(_uid uuid, _class uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.classes WHERE id = _class AND owner_id = _uid);
$$;

-- ============ CLASS MEMBERS ============
CREATE TABLE public.class_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  role TEXT NOT NULL DEFAULT 'student',
  full_name TEXT,
  email TEXT,
  student_no TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (class_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.class_members TO authenticated;
GRANT ALL ON public.class_members TO service_role;
ALTER TABLE public.class_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_class_member(_uid uuid, _class uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.class_members WHERE class_id = _class AND user_id = _uid)
      OR EXISTS (SELECT 1 FROM public.classes WHERE id = _class AND owner_id = _uid);
$$;

CREATE POLICY "Members view classmates" ON public.class_members
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR is_class_teacher(auth.uid(), class_id) OR is_super_admin(auth.uid()));
CREATE POLICY "Users join class" ON public.class_members
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Teacher manage members" ON public.class_members
  FOR ALL TO authenticated USING (is_class_teacher(auth.uid(), class_id)) WITH CHECK (is_class_teacher(auth.uid(), class_id));
CREATE POLICY "Student leave class" ON public.class_members
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE POLICY "View own or member classes" ON public.classes
  FOR SELECT TO authenticated USING (owner_id = auth.uid() OR is_class_member(auth.uid(), id) OR is_super_admin(auth.uid()));
CREATE POLICY "Teacher manage own classes" ON public.classes
  FOR ALL TO authenticated USING (owner_id = auth.uid() OR is_super_admin(auth.uid())) WITH CHECK (owner_id = auth.uid() OR is_super_admin(auth.uid()));

-- ============ TESTS ============
CREATE TABLE public.tests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  created_by UUID NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  subject TEXT,
  class_level TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  total_marks NUMERIC NOT NULL DEFAULT 0,
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tests TO authenticated;
GRANT ALL ON public.tests TO service_role;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_test_teacher(_uid uuid, _test uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tests t JOIN public.classes c ON c.id = t.class_id
    WHERE t.id = _test AND c.owner_id = _uid
  );
$$;

CREATE OR REPLACE FUNCTION public.is_test_member(_uid uuid, _test uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.tests t
    WHERE t.id = _test AND public.is_class_member(_uid, t.class_id)
  );
$$;

CREATE POLICY "Class members view tests" ON public.tests
  FOR SELECT TO authenticated USING (is_class_member(auth.uid(), class_id) OR is_super_admin(auth.uid()));
CREATE POLICY "Teacher manage tests" ON public.tests
  FOR ALL TO authenticated USING (is_class_teacher(auth.uid(), class_id) OR is_super_admin(auth.uid())) WITH CHECK (is_class_teacher(auth.uid(), class_id) OR is_super_admin(auth.uid()));

-- ============ TEST QUESTIONS ============
CREATE TABLE public.test_questions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  test_id UUID NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL DEFAULT 'mcq',
  prompt TEXT NOT NULL,
  options JSONB,
  correct_option INTEGER,
  marks NUMERIC NOT NULL DEFAULT 1,
  model_answer TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_questions TO authenticated;
GRANT ALL ON public.test_questions TO service_role;
ALTER TABLE public.test_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members view questions" ON public.test_questions
  FOR SELECT TO authenticated USING (is_test_member(auth.uid(), test_id) OR is_super_admin(auth.uid()));
CREATE POLICY "Teacher manage questions" ON public.test_questions
  FOR ALL TO authenticated USING (is_test_teacher(auth.uid(), test_id) OR is_super_admin(auth.uid())) WITH CHECK (is_test_teacher(auth.uid(), test_id) OR is_super_admin(auth.uid()));

-- ============ TEST SUBMISSIONS ============
CREATE TABLE public.test_submissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  test_id UUID NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  student_id UUID NOT NULL,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  score NUMERIC,
  max_score NUMERIC,
  ai_feedback JSONB,
  status TEXT NOT NULL DEFAULT 'submitted',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (test_id, student_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.test_submissions TO authenticated;
GRANT ALL ON public.test_submissions TO service_role;
ALTER TABLE public.test_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Student or teacher view submissions" ON public.test_submissions
  FOR SELECT TO authenticated USING (student_id = auth.uid() OR is_test_teacher(auth.uid(), test_id) OR is_super_admin(auth.uid()));
CREATE POLICY "Student submit own" ON public.test_submissions
  FOR INSERT TO authenticated WITH CHECK (student_id = auth.uid() AND is_test_member(auth.uid(), test_id));
CREATE POLICY "Student or teacher update submissions" ON public.test_submissions
  FOR UPDATE TO authenticated USING (student_id = auth.uid() OR is_test_teacher(auth.uid(), test_id));

-- ============ updated_at triggers ============
CREATE TRIGGER trg_teachers_updated BEFORE UPDATE ON public.teachers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_classes_updated BEFORE UPDATE ON public.classes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_tests_updated BEFORE UPDATE ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================
-- source: 20260605034316_79eaa512-e28f-47d5-972c-2c7aaaabad0f.sql
-- ============================================================
CREATE TABLE public.self_attempts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  title text NOT NULL,
  subject text,
  class_level text,
  paper jsonb NOT NULL,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  score numeric,
  max_score numeric,
  ai_feedback jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.self_attempts TO authenticated;
GRANT ALL ON public.self_attempts TO service_role;

ALTER TABLE public.self_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own self attempts"
  ON public.self_attempts FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE TRIGGER set_self_attempts_updated_at
  BEFORE UPDATE ON public.self_attempts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
-- ============================================================
-- source: 20260613112852_15be1c87-1f24-48f2-942d-2f615109e32a.sql
-- ============================================================

-- 1. Institution members: restrict full row to self + admins (was: any institution member could read all emails)
DROP POLICY IF EXISTS "Members view same institution" ON public.institution_members;
CREATE POLICY "Members view own institution row"
  ON public.institution_members FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_institution_admin(auth.uid(), institution_id) OR public.is_super_admin(auth.uid()));

-- 2. NCERT cache: require authentication
DROP POLICY IF EXISTS "NCERT cache readable by everyone" ON public.ncert_pdf_cache;
CREATE POLICY "NCERT cache readable by authenticated"
  ON public.ncert_pdf_cache FOR SELECT
  TO authenticated
  USING (true);

-- 3. payment-screenshots: allow admins to delete
DROP POLICY IF EXISTS "Admins delete payment screenshots" ON storage.objects;
CREATE POLICY "Admins delete payment screenshots"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'payment-screenshots' AND public.has_role(auth.uid(), 'admin'));

-- 4. user_roles: explicit restrictive insert to block self role assignment
DROP POLICY IF EXISTS "Only admins insert roles" ON public.user_roles;
CREATE POLICY "Only admins insert roles"
  ON public.user_roles AS RESTRICTIVE FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 5. Lock down trigger-only function from API execution
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- ============================================================
-- source: 20260613113915_3511bd36-327d-472a-ac2d-065427e31601.sql
-- ============================================================

-- Profile gamification columns
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS xp INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS level INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS streak_days INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS longest_streak INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_active_date DATE,
  ADD COLUMN IF NOT EXISTS avatar_emoji TEXT DEFAULT '🦊';

-- Achievements catalog
CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '🏆',
  xp_reward INTEGER NOT NULL DEFAULT 50,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.achievements TO authenticated;
GRANT ALL ON public.achievements TO service_role;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone signed in can view achievements"
  ON public.achievements FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage achievements"
  ON public.achievements FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- User achievements
CREATE TABLE IF NOT EXISTS public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, achievement_id)
);
GRANT SELECT, INSERT ON public.user_achievements TO authenticated;
GRANT ALL ON public.user_achievements TO service_role;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own achievements"
  ON public.user_achievements FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Users insert own achievements"
  ON public.user_achievements FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- XP events (leaderboard source)
CREATE TABLE IF NOT EXISTS public.xp_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  amount INTEGER NOT NULL,
  meta JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_xp_events_user_created ON public.xp_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_xp_events_created ON public.xp_events(created_at DESC);
GRANT SELECT, INSERT ON public.xp_events TO authenticated;
GRANT ALL ON public.xp_events TO service_role;
ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own xp events"
  ON public.xp_events FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users insert own xp events"
  ON public.xp_events FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Daily quizzes
CREATE TABLE IF NOT EXISTS public.daily_quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_date DATE NOT NULL UNIQUE,
  class_level TEXT NOT NULL,
  subject TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  questions JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.daily_quizzes TO authenticated;
GRANT ALL ON public.daily_quizzes TO service_role;
ALTER TABLE public.daily_quizzes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users view daily quiz"
  ON public.daily_quizzes FOR SELECT TO authenticated USING (true);

-- Daily quiz attempts
CREATE TABLE IF NOT EXISTS public.daily_quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_id UUID NOT NULL REFERENCES public.daily_quizzes(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  total INTEGER NOT NULL,
  time_seconds INTEGER NOT NULL DEFAULT 0,
  xp_earned INTEGER NOT NULL DEFAULT 0,
  answers JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, quiz_id)
);
CREATE INDEX IF NOT EXISTS idx_daily_attempts_quiz_score ON public.daily_quiz_attempts(quiz_id, score DESC, time_seconds ASC);
GRANT SELECT, INSERT ON public.daily_quiz_attempts TO authenticated;
GRANT ALL ON public.daily_quiz_attempts TO service_role;
ALTER TABLE public.daily_quiz_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own attempts"
  ON public.daily_quiz_attempts FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Signed-in users view quiz leaderboard"
  ON public.daily_quiz_attempts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users insert own attempt"
  ON public.daily_quiz_attempts FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Seed achievements
INSERT INTO public.achievements (code, name, description, emoji, xp_reward) VALUES
  ('first_steps',     'First Steps',      'Earn your first XP',                    '👶', 10),
  ('streak_3',        'On Fire',          'Keep a 3-day streak',                   '🔥', 30),
  ('streak_7',        'Week Warrior',     'Keep a 7-day streak',                   '⚡', 75),
  ('streak_30',       'Unstoppable',      'Keep a 30-day streak',                  '💎', 300),
  ('notes_5',         'Curious Mind',     'Generate 5 sets of notes',              '📚', 50),
  ('quiz_perfect',    'Bullseye',         'Score 100% on a daily quiz',            '🎯', 100),
  ('top10_daily',     'Top 10 Today',     'Finish in today\u2019s top 10 leaderboard',  '🏅', 80),
  ('level_5',         'Rising Star',      'Reach Level 5',                         '⭐', 100),
  ('level_10',        'Scholar',          'Reach Level 10',                        '🎓', 250)
ON CONFLICT (code) DO NOTHING;

-- ============================================================
-- source: 20260708023634_ce77b547-6509-4c9b-99ec-afc28f1a6c36.sql
-- ============================================================

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS class_level TEXT;

-- daily_quizzes: one per (date, class_level) instead of one per date
ALTER TABLE public.daily_quizzes DROP CONSTRAINT IF EXISTS daily_quizzes_quiz_date_key;
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'daily_quizzes_date_class_unique'
  ) THEN
    ALTER TABLE public.daily_quizzes
      ADD CONSTRAINT daily_quizzes_date_class_unique UNIQUE (quiz_date, class_level);
  END IF;
END $$;

-- Make sure class_level is NOT NULL going forward (backfill existing rows)
UPDATE public.daily_quizzes SET class_level = COALESCE(class_level, '10');
ALTER TABLE public.daily_quizzes ALTER COLUMN class_level SET NOT NULL;

