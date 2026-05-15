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