import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Flame, Trophy } from "lucide-react";
import { getLeaderboard } from "@/lib/gamification.functions";
import { useAuth } from "@/hooks/use-auth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Board = Awaited<ReturnType<typeof getLeaderboard>>;

export function Leaderboard() {
  const { user } = useAuth();
  const fetchBoard = useServerFn(getLeaderboard);
  const [board, setBoard] = useState<Board | null>(null);

  useEffect(() => {
    if (!user) return;
    fetchBoard({}).then(setBoard).catch(() => {});
  }, [user?.id]);

  if (!user) return null;
  if (!board) return <div className="h-[260px] animate-pulse rounded-3xl bg-card/60" />;

  return (
    <div className="rounded-3xl border border-white/10 bg-card p-5">
      <div className="mb-3 flex items-center gap-2">
        <Trophy className="h-4 w-4 text-accent" />
        <h3 className="font-display text-base font-bold">Leaderboard</h3>
      </div>
      <Tabs defaultValue="daily">
        <TabsList className="grid w-full grid-cols-2 rounded-2xl">
          <TabsTrigger value="daily" className="rounded-xl">Today's Quiz</TabsTrigger>
          <TabsTrigger value="all" className="rounded-xl">All-time</TabsTrigger>
        </TabsList>
        <TabsContent value="daily" className="mt-3 space-y-1.5">
          {board.daily.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No one has played yet. Be the first today! 🥇
            </p>
          ) : (
            board.daily.map((r) => <Row key={r.user_id} rank={r.rank} avatar={r.avatar} name={r.name} value={`${r.score}/5`} sub={`${r.time}s`} me={r.isMe} />)
          )}
        </TabsContent>
        <TabsContent value="all" className="mt-3 space-y-1.5">
          {board.allTime.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Start earning XP to climb!</p>
          ) : (
            board.allTime.map((r) => (
              <Row
                key={r.user_id}
                rank={r.rank}
                avatar={r.avatar}
                name={r.name}
                value={`${r.xp} XP`}
                sub={
                  <span className="inline-flex items-center gap-0.5">
                    <Flame className="h-3 w-3 text-orange-400" /> {r.streak}d
                  </span>
                }
                me={r.isMe}
              />
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Row({
  rank,
  avatar,
  name,
  value,
  sub,
  me,
}: {
  rank: number;
  avatar: string;
  name: string;
  value: string;
  sub: React.ReactNode;
  me: boolean;
}) {
  const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : null;
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${
        me ? "bg-primary/20 ring-1 ring-primary/40" : "hover:bg-muted/50"
      }`}
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold">
        {medal ?? rank}
      </span>
      <span className="text-xl">{avatar}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {name}
          {me && <span className="ml-1.5 text-[10px] font-bold uppercase text-primary">you</span>}
          {rank === 1 && <Crown className="ml-1 inline h-3.5 w-3.5 text-yellow-400" />}
        </p>
        <p className="text-[11px] text-muted-foreground">{sub}</p>
      </div>
      <span className="font-display text-sm font-bold">{value}</span>
    </div>
  );
}
