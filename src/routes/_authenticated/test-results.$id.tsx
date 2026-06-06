import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Users, BarChart3, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import { getTestResults } from "@/lib/tests.functions";

export const Route = createFileRoute("/_authenticated/test-results/$id")({
  head: () => ({ meta: [{ title: "Test results · Noetrix" }] }),
  component: ResultsPage,
});

type Row = { id: string; name: string; email: string | null; score: number | null; max_score: number | null; submitted_at: string };

function ResultsPage() {
  const { id } = Route.useParams();
  const get = useServerFn(getTestResults);
  const [test, setTest] = useState<{ title: string; total_marks: number } | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [studentCount, setStudentCount] = useState(0);

  useEffect(() => {
    get({ data: { testId: id } }).then((r) => {
      if (!r.ok) { toast.error(r.error); return; }
      setTest(r.test as any); setRows(r.rows as Row[]); setStudentCount(r.studentCount);
    });
  }, [id]);

  const submitted = rows.length;
  const pcts = rows.map((r) => (r.max_score ? ((r.score ?? 0) / r.max_score) * 100 : 0));
  const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
  const top = pcts.length ? Math.round(Math.max(...pcts)) : 0;
  const sorted = [...rows].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b">
        <div className="mx-auto max-w-4xl flex items-center justify-between px-4 py-3">
          <Link to="/classes" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Classes
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        {test && <h1 className="font-display text-2xl font-semibold">{test.title}</h1>}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat icon={<Users className="h-4 w-4" />} label="Submitted" value={`${submitted}/${studentCount || submitted}`} />
          <Stat icon={<BarChart3 className="h-4 w-4" />} label="Avg score" value={`${avg}%`} />
          <Stat icon={<Trophy className="h-4 w-4" />} label="Top score" value={`${top}%`} />
          <Stat icon={<BarChart3 className="h-4 w-4" />} label="Max marks" value={`${test?.total_marks ?? 0}`} />
        </div>

        <div className="rounded-2xl border bg-card p-5">
          <h2 className="font-display font-semibold mb-3">Student results</h2>
          {sorted.length === 0 && <p className="text-sm text-muted-foreground">No submissions yet.</p>}
          <ul className="divide-y">
            {sorted.map((r) => {
              const p = r.max_score ? Math.round(((r.score ?? 0) / r.max_score) * 100) : 0;
              return (
                <li key={r.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="text-sm font-medium">{r.name}</p>
                    {r.email && <p className="text-xs text-muted-foreground">{r.email}</p>}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="hidden sm:block h-2 w-28 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-primary" style={{ width: `${p}%` }} />
                    </div>
                    <Badge variant={p >= 33 ? "default" : "destructive"} className="rounded-full">{r.score}/{r.max_score}</Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </main>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon}{label}</div>
      <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
    </div>
  );
}