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