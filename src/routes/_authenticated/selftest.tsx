import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowLeft, Trash2, TrendingUp, ClipboardCheck, Sparkles,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import { listMyAttempts, deleteAttempt } from "@/lib/selftest.functions";

export const Route = createFileRoute("/_authenticated/selftest")({
  head: () => ({ meta: [{ title: "My Self-tests · Noetrix" }] }),
  component: SelfTestDashboard,
});

type Attempt = {
  id: string; title: string; subject: string | null; class_level: string | null;
  score: number | null; max_score: number | null; created_at: string;
};

function SelfTestDashboard() {
  const navigate = useNavigate();
  const list = useServerFn(listMyAttempts);
  const del = useServerFn(deleteAttempt);
  const [items, setItems] = useState<Attempt[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = () =>
    list({}).then((r) => {
      if (r.ok) setItems(r.items as Attempt[]);
      setLoading(false);
    });
  useEffect(() => { refresh(); }, []);

  const pct = (a: Attempt) =>
    a.max_score && a.max_score > 0 ? Math.round(((a.score ?? 0) / a.max_score) * 100) : 0;

  const chartData = useMemo(
    () =>
      [...items]
        .reverse()
        .map((a, i) => ({ name: `#${i + 1}`, score: pct(a), title: a.title })),
    [items],
  );

  const avg = items.length
    ? Math.round(items.reduce((s, a) => s + pct(a), 0) / items.length)
    : 0;
  const best = items.length ? Math.max(...items.map(pct)) : 0;
  const trend =
    items.length >= 2 ? pct(items[0]) - pct(items[items.length - 1]) : 0;

  const remove = async (id: string) => {
    if (!confirm("Delete this attempt?")) return;
    const r = await del({ data: { id } });
    if (r.ok) refresh(); else toast.error(r.error);
  };

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b">
        <div className="mx-auto max-w-4xl flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Home
          </Link>
          <h1 className="font-semibold">My Self-tests</h1>
          <Button size="sm" asChild>
            <Link to="/papers"><Sparkles className="h-4 w-4 mr-1.5" /> New paper</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 space-y-8">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "Attempts", value: items.length },
            { label: "Average score", value: `${avg}%` },
            { label: "Best score", value: `${best}%` },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="mt-1 font-display text-2xl font-semibold">{s.value}</p>
            </div>
          ))}
        </div>

        {items.length >= 2 && (
          <div className="rounded-2xl border bg-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-semibold flex items-center gap-2">
                <TrendingUp className="h-4 w-4" /> Improvement
              </h2>
              <Badge variant={trend >= 0 ? "default" : "secondary"} className="rounded-full">
                {trend >= 0 ? "+" : ""}{trend}% vs first
              </Badge>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ left: -20, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(v: number) => [`${v}%`, "Score"]}
                    labelFormatter={(_, p) => (p?.[0]?.payload?.title ?? "") as string}
                  />
                  <Line type="monotone" dataKey="score" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5" /> Past attempts
          </h2>
          {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {!loading && items.length === 0 && (
            <div className="rounded-2xl border bg-card p-6 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                You haven't taken any self-test yet. Generate a paper and choose “Take as self-test”.
              </p>
              <Button asChild><Link to="/papers">Generate a paper</Link></Button>
            </div>
          )}
          <ul className="space-y-2">
            {items.map((a) => (
              <li key={a.id} className="flex items-center justify-between rounded-xl border bg-card p-4">
                <button className="text-left flex-1" onClick={() => navigate({ to: "/attempt/$id", params: { id: a.id } })}>
                  <p className="font-medium truncate">{a.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {a.subject && <Badge variant="secondary" className="rounded-full">{a.subject}</Badge>}
                    {a.class_level && <span>Class {a.class_level}</span>}
                    <span>{new Date(a.created_at).toLocaleDateString()}</span>
                  </div>
                </button>
                <div className="flex items-center gap-3 pl-3">
                  <span className="font-display font-semibold">{pct(a)}%</span>
                  <Button variant="ghost" size="icon" onClick={() => remove(a.id)} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}