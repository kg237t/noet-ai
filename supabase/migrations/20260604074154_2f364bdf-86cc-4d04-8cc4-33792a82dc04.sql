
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
