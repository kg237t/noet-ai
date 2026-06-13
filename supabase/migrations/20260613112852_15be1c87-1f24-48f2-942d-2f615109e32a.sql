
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
