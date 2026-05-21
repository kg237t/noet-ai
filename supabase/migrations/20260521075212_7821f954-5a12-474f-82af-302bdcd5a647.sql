
ALTER TABLE public.cached_notes
  ADD COLUMN IF NOT EXISTS class_level TEXT,
  ADD COLUMN IF NOT EXISTS subject TEXT,
  ADD COLUMN IF NOT EXISTS chapter_title TEXT;

CREATE INDEX IF NOT EXISTS cached_notes_lookup_idx
  ON public.cached_notes (kind, class_level, subject, chapter_title);
