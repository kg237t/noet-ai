import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Copy, Trash2, Users, FileText, BarChart3, PenLine, Plus, Share2, TrendingUp, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import { getClass, removeMember, deleteClass } from "@/lib/classes.functions";
import { listClassTests, deleteTest } from "@/lib/tests.functions";

export const Route = createFileRoute("/_authenticated/classes/$id")({
  head: () => ({ meta: [{ title: "Class · Noetrix" }] }),
  component: ClassDetail,
});

type Member = {
  id: string; user_id: string; role: string; full_name: string | null;
  email: string | null; student_no: string | null;
};
type ClassRow = {
  id: string; name: string; subject: string | null; class_level: string | null;
  join_code: string; description: string | null;
};
type TestRow = {
  id: string; title: string; subject: string | null; status: string;
  total_marks: number; duration_minutes: number; submissionCount: number;
  mySubmission: { score: number | null; max_score: number | null } | null;
};

function ClassDetail() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  const get = useServerFn(getClass);
  const remove = useServerFn(removeMember);
  const del = useServerFn(deleteClass);
  const listTests = useServerFn(listClassTests);
  const delTest = useServerFn(deleteTest);

  const [cls, setCls] = useState<ClassRow | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [isTeacher, setIsTeacher] = useState(false);
  const [tests, setTests] = useState<TestRow[]>([]);

  const load = () =>
    get({ data: { id } }).then((r) => {
      if (r.ok) { setCls(r.classRow as ClassRow); setMembers(r.members as Member[]); setIsTeacher(r.isTeacher); }
      else toast.error(r.error);
    });
  const loadTests = () =>
    listTests({ data: { classId: id } }).then((r) => {
      if (r.ok) setTests(r.items as TestRow[]);
    });
  useEffect(() => { load(); loadTests(); }, [id]);

  const kick = async (memberId: string) => {
    const r = await remove({ data: { memberId } });
    if (r.ok) load(); else toast.error(r.error);
  };
  const removeClass = async () => {
    if (!confirm("Delete this class and all its tests? This cannot be undone.")) return;
    const r = await del({ data: { id } });
    if (r.ok) { toast.success("Deleted"); navigate({ to: "/classes" }); } else toast.error(r.error);
  };

  const removeTest = async (testId: string) => {
    if (!confirm("Delete this test and all its submissions?")) return;
    const r = await delTest({ data: { testId } });
    if (r.ok) { toast.success("Test deleted"); loadTests(); } else toast.error(r.error);
  };

  const students = members.filter((m) => m.role === "student");

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b">
        <div className="mx-auto max-w-4xl flex items-center justify-between px-4 py-3">
          <Link to="/classes" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Classes
          </Link>
          {isTeacher && (
            <Button variant="ghost" size="sm" onClick={removeClass} className="text-muted-foreground hover:text-destructive">
              <Trash2 className="h-4 w-4 mr-1.5" /> Delete
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 space-y-6">
        {!cls && <p className="text-sm text-muted-foreground">Loading…</p>}
        {cls && (
          <>
            <div>
              <h1 className="font-display text-2xl font-semibold">{cls.name}</h1>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                {cls.subject && <Badge variant="secondary" className="rounded-full">{cls.subject}</Badge>}
                {cls.class_level && <Badge variant="secondary" className="rounded-full">Class {cls.class_level}</Badge>}
                {isTeacher && (
                  <>
                    <button onClick={() => { navigator.clipboard.writeText(cls.join_code); toast.success("Code copied"); }}
                      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono hover:bg-muted">
                      {cls.join_code} <Copy className="h-3 w-3" /></button>
                    <button onClick={() => {
                      const url = `${window.location.origin}/classes?join=${cls.join_code}`;
                      navigator.clipboard.writeText(url);
                      toast.success("Invite link copied");
                    }}
                      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 hover:bg-muted">
                      <Share2 className="h-3 w-3" /> Share invite
                    </button>
                  </>
                )}
              </div>
              {cls.description && <p className="mt-3 text-sm text-muted-foreground">{cls.description}</p>}
            </div>

            {/* Stats */}
            {(() => {
              const completed = tests.filter((t) => isTeacher ? t.submissionCount > 0 : !!t.mySubmission);
              const totalScore = completed.reduce((acc, t) => {
                if (isTeacher) return acc;
                return acc + (t.mySubmission?.score ?? 0);
              }, 0);
              const maxScore = completed.reduce((acc, t) => {
                if (isTeacher) return acc;
                return acc + (t.mySubmission?.max_score ?? 0);
              }, 0);
              const avg = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : null;
              const totalSubs = tests.reduce((a, t) => a + (t.submissionCount || 0), 0);
              return (
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-2xl border bg-card p-4">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" /> Students</div>
                    <p className="font-display text-2xl font-semibold mt-1">{students.length}</p>
                  </div>
                  <div className="rounded-2xl border bg-card p-4">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground"><FileText className="h-3.5 w-3.5" /> Tests</div>
                    <p className="font-display text-2xl font-semibold mt-1">{tests.length}</p>
                  </div>
                  <div className="rounded-2xl border bg-card p-4">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {isTeacher ? <><TrendingUp className="h-3.5 w-3.5" /> Submissions</> : <><Trophy className="h-3.5 w-3.5" /> Your average</>}
                    </div>
                    <p className="font-display text-2xl font-semibold mt-1">
                      {isTeacher ? totalSubs : avg !== null ? `${avg}%` : "—"}
                    </p>
                  </div>
                </div>
              );
            })()}

            <div className="rounded-2xl border bg-card p-5">
              <h2 className="font-display font-semibold flex items-center gap-2 mb-3">
                <Users className="h-4 w-4" /> Students ({students.length})
              </h2>
              {students.length === 0 && <p className="text-sm text-muted-foreground">No students have joined yet. Share the class code.</p>}
              <ul className="divide-y">
                {students.map((m) => (
                  <li key={m.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="text-sm font-medium">{m.full_name ?? "Student"}</p>
                      {m.email && <p className="text-xs text-muted-foreground">{m.email}</p>}
                    </div>
                    {isTeacher && (
                      <Button variant="ghost" size="icon" onClick={() => kick(m.id)} className="text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display font-semibold flex items-center gap-2">
                  <FileText className="h-4 w-4" /> Tests ({tests.length})
                </h2>
                {isTeacher && (
                  <Button asChild size="sm" variant="outline">
                    <Link to="/papers"><Plus className="h-4 w-4 mr-1.5" /> Create from paper</Link>
                  </Button>
                )}
              </div>
              {tests.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  {isTeacher
                    ? "No tests yet. Generate a paper in the Paper Generator, then tap “Assign to class”."
                    : "No tests have been assigned yet."}
                </p>
              )}
              <ul className="divide-y">
                {tests.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{t.title}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
                        <Badge variant="secondary" className="rounded-full">{t.total_marks} marks</Badge>
                        <Badge variant="secondary" className="rounded-full">{t.duration_minutes} min</Badge>
                        {isTeacher
                          ? <span>{t.submissionCount} submitted</span>
                          : t.mySubmission
                            ? <span>Scored {t.mySubmission.score}/{t.mySubmission.max_score}</span>
                            : <span>Not attempted</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isTeacher ? (
                        <>
                          <Button asChild size="sm" variant="outline">
                            <Link to="/test-results/$id" params={{ id: t.id }}>
                              <BarChart3 className="h-4 w-4 mr-1.5" /> Results
                            </Link>
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => removeTest(t.id)}
                            className="text-muted-foreground hover:text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <Button asChild size="sm" variant={t.mySubmission ? "outline" : "default"}>
                          <Link to="/test/$id" params={{ id: t.id }}>
                            <PenLine className="h-4 w-4 mr-1.5" />
                            {t.mySubmission ? "Review" : "Take test"}
                          </Link>
                        </Button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </main>
    </div>
  );
}