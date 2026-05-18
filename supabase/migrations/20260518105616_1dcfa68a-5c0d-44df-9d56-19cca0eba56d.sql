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