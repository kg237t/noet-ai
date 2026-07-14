import { useEffect, useState } from "react";
import { Flame, Pencil, Sparkles, Trophy } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getMyStats, pingActivity } from "@/lib/gamification.functions";
import { useAuth } from "@/hooks/use-auth";
import { ProfileEditor } from "@/components/ProfileEditor";

type Stats = Awaited<ReturnType<typeof getMyStats>>;

export function GamificationStrip() {
  const { user } = useAuth();
  const fetchStats = useServerFn(getMyStats);
  const ping = useServerFn(pingActivity);
  const [stats, setStats] = useState<Stats | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const load = () => {
    ping({})
      .catch(() => {})
      .finally(() => fetchStats({}).then(setStats).catch(() => {}));
  };

  useEffect(() => {
    if (!user) return;
    load();
    const onUpdate = () => fetchStats({}).then(setStats).catch(() => {});
    window.addEventListener("profile:updated", onUpdate);
    return () => window.removeEventListener("profile:updated", onUpdate);
  }, [user?.id]);

  if (!user || !stats) {
    return (
      <div className="h-[120px] w-full animate-pulse rounded-3xl bg-card/60" />
    );
  }


  const pct = Math.min(100, Math.round((stats.intoLevel / stats.nextLevelXp) * 100));
  const goalPct = Math.min(100, Math.round(((stats.xp % stats.dailyGoalXp) / stats.dailyGoalXp) * 100));

  return (
    <>
    <div className="float-up relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-primary/30 via-primary/10 to-accent/20 p-5 shadow-[var(--shadow-glow)]">
      <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-accent/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-12 h-48 w-48 rounded-full bg-primary/30 blur-3xl" />

      <div className="relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="group relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-background/40 text-3xl backdrop-blur transition hover:scale-105 hover:bg-background/60"
          aria-label="Edit profile"
        >
          {stats.avatar}
          <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[var(--shadow-glow)]">
            <Pencil className="h-3 w-3" />
          </span>
        </button>

        <div className="min-w-0">
          <p className="truncate text-xs font-semibold uppercase tracking-wider text-primary-foreground/80">
            Hi {stats.fullName?.split(" ")[0] || "Learner"} 👋
          </p>
          <p className="font-display text-2xl font-bold">Level {stats.level}</p>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-background/30">
            <div className="xp-bar h-full rounded-full transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-foreground/70">
            {stats.intoLevel} / {stats.nextLevelXp} XP to Level {stats.level + 1}
          </p>
        </div>
        <div className="col-span-2 grid grid-cols-3 gap-2 sm:col-span-1 sm:flex sm:gap-3">
          <StatPill icon={<Flame className="h-4 w-4" />} label="Streak" value={`${stats.streak}d`} tint="warning" />
          <StatPill icon={<Sparkles className="h-4 w-4" />} label="XP" value={stats.xp.toString()} tint="primary" />
          <StatPill icon={<Trophy className="h-4 w-4" />} label="Badges" value={stats.achievements.toString()} tint="accent" />
        </div>
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-3 rounded-2xl bg-background/30 px-4 py-2.5 backdrop-blur">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold">Daily goal</span>
          <span className="text-foreground/60">+{stats.dailyGoalXp} XP</span>
        </div>
        <div className="flex-1 max-w-[200px] h-1.5 overflow-hidden rounded-full bg-background/40">
          <div className="xp-bar h-full" style={{ width: `${goalPct}%` }} />
        </div>
        <span className="text-xs font-semibold">{goalPct}%</span>
      </div>
    </div>
    <ProfileEditor open={editOpen} onOpenChange={setEditOpen} onSaved={load} />
    </>
  );
}

function StatPill({
  icon,
  label,
  value,
  tint,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tint: "warning" | "primary" | "accent";
}) {
  const tintClass = {
    warning: "from-orange-500/30 to-amber-500/20 text-orange-200",
    primary: "from-primary/40 to-primary/10 text-primary-foreground",
    accent: "from-accent/40 to-accent/10 text-accent-foreground",
  }[tint];
  return (
    <div className={`flex items-center gap-2 rounded-2xl bg-gradient-to-br ${tintClass} px-3 py-2 backdrop-blur`}>
      {icon}
      <div className="leading-tight">
        <p className="text-[10px] font-semibold uppercase tracking-wider opacity-80">{label}</p>
        <p className="font-display text-sm font-bold">{value}</p>
      </div>
    </div>
  );
}
