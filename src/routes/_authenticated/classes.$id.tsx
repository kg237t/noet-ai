import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Copy, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import { getClass, removeMember, deleteClass } from "@/lib/classes.functions";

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

function ClassDetail() {
  const { id } = Route.useParams();
  const navigate = Route.useNavigate();
  const get = useServerFn(getClass);
  const remove = useServerFn(removeMember);
  const del = useServerFn(deleteClass);

  const [cls, setCls] = useState<ClassRow | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [isTeacher, setIsTeacher] = useState(false);

  const load = () =>
    get({ data: { id } }).then((r) => {
      if (r.ok) { setCls(r.classRow as ClassRow); setMembers(r.members as Member[]); setIsTeacher(r.isTeacher); }
      else toast.error(r.error);
    });
  useEffect(() => { load(); }, [id]);

  const kick = async (memberId: string) => {
    const r = await remove({ data: { memberId } });
    if (r.ok) load(); else toast.error(r.error);
  };
  const removeClass = async () => {
    if (!confirm("Delete this class and all its tests? This cannot be undone.")) return;
    const r = await del({ data: { id } });
    if (r.ok) { toast.success("Deleted"); navigate({ to: "/classes" }); } else toast.error(r.error);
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
                  <button onClick={() => { navigator.clipboard.writeText(cls.join_code); toast.success("Code copied"); }}
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono hover:bg-muted">
                    {cls.join_code} <Copy className="h-3 w-3" /></button>
                )}
              </div>
              {cls.description && <p className="mt-3 text-sm text-muted-foreground">{cls.description}</p>}
            </div>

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

            <p className="text-xs text-muted-foreground text-center">
              Tests &amp; AI-reviewed assessments for this class are coming in the next step.
            </p>
          </>
        )}
      </main>
    </div>
  );
}