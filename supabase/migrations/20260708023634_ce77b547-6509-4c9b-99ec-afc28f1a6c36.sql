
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
