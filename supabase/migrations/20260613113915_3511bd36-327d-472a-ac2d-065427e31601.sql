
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
