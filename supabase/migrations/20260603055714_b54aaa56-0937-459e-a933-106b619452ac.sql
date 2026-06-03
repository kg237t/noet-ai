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