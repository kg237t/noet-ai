import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Zap } from "lucide-react";
import { getMyProfile, type ProfileDTO } from "@/lib/user.functions";
import { useAuth } from "@/hooks/use-auth";

export function QuotaBadge() {
  const { user, loading } = useAuth();
  const fetchProfile = useServerFn(getMyProfile);
  const [p, setP] = useState<ProfileDTO | null>(null);

  useEffect(() => {
    if (!user) return;
    fetchProfile({}).then(setP).catch(() => {});
  }, [user?.id]);

  if (loading || !user || !p) return null;

  const isUnlimited = p.plan === "unlimited" || p.notes_limit > 9999;
  const notesPct = isUnlimited ? 0 : (p.notes_used_this_month / Math.max(1, p.notes_limit)) * 100;
  const papersPct = isUnlimited ? 0 : (p.papers_used_this_month / Math.max(1, p.papers_limit)) * 100;
  const exhausted = !isUnlimited && (notesPct >= 100 || papersPct >= 100);
  const warn = !isUnlimited && (notesPct >= 80 || papersPct >= 80);

  const tone = exhausted
    ? "border-destructive/40 bg-destructive/10 text-destructive"
    : warn
      ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
      : "border-primary/20 bg-primary/5 text-primary";

  return (
    <Link
      to="/upgrade"
      className={`hidden md:inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-medium ${tone}`}
      title={exhausted ? "Limit reached — upgrade to continue" : "Your monthly quota"}
    >
      <Zap className="h-3 w-3" />
      {isUnlimited ? (
        <span>Unlimited</span>
      ) : (
        <span>
          Notes {p.notes_used_this_month}/{p.notes_limit} · Papers{" "}
          {p.papers_used_this_month}/{p.papers_limit}
        </span>
      )}
    </Link>
  );
}