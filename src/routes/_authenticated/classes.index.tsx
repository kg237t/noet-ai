import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Plus, Users, GraduationCap, Copy, LogIn, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import {
  myTeacherStatus, becomeTeacher, createClass, listMyClasses, joinClass,
} from "@/lib/classes.functions";

export const Route = createFileRoute("/_authenticated/classes/")({
  head: () => ({ meta: [{ title: "My Classes · Noetrix" }] }),
  component: ClassesPage,
});

type ClassRow = {
  id: string; name: string; subject: string | null; class_level: string | null;
  join_code: string; description: string | null;
};

function ClassesPage() {
  const navigate = useNavigate();
  const status = useServerFn(myTeacherStatus);
  const register = useServerFn(becomeTeacher);
  const create = useServerFn(createClass);
  const list = useServerFn(listMyClasses);
  const join = useServerFn(joinClass);

  const [isTeacher, setIsTeacher] = useState<boolean | null>(null);
  const [teaching, setTeaching] = useState<ClassRow[]>([]);
  const [enrolled, setEnrolled] = useState<ClassRow[]>([]);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({ name: "", subject: "", class_level: "", description: "" });
  const [joinForm, setJoinForm] = useState({ code: "", full_name: "" });
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  const refresh = () =>
    list({}).then((r) => {
      if (r.ok) { setTeaching(r.teaching as ClassRow[]); setEnrolled(r.enrolled as ClassRow[]); }
    });

  useEffect(() => {
    status({}).then((r) => setIsTeacher(r.isTeacher)).catch(() => setIsTeacher(false));
    refresh();
  }, []);

  const doRegister = async () => {
    if (name.trim().length < 2) { toast.error("Enter your name"); return; }
    setBusy(true);
    try {
      const r = await register({ data: { full_name: name.trim() } });
      if (r.ok) { toast.success("You're now a teacher!"); setIsTeacher(true); }
      else toast.error(r.error);
    } finally { setBusy(false); }
  };

  const doCreate = async () => {
    if (form.name.trim().length < 2) { toast.error("Enter a class name"); return; }
    setBusy(true);
    try {
      const r = await create({ data: form });
      if (r.ok) {
        toast.success(`Class created · code ${r.classRow.join_code}`);
        setForm({ name: "", subject: "", class_level: "", description: "" });
        setCreateOpen(false);
        refresh();
      } else toast.error(r.error);
    } finally { setBusy(false); }
  };

  const doJoin = async () => {
    if (joinForm.code.trim().length < 4 || joinForm.full_name.trim().length < 1) {
      toast.error("Enter the code and your name"); return;
    }
    setBusy(true);
    try {
      const r = await join({ data: joinForm });
      if (r.ok) {
        toast.success(`Joined ${r.name}`);
        setJoinForm({ code: "", full_name: "" });
        setJoinOpen(false);
        refresh();
      } else toast.error(r.error);
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b">
        <div className="mx-auto max-w-5xl flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Home
          </Link>
          <h1 className="font-semibold">Classes</h1>
          <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm"><LogIn className="h-4 w-4 mr-1.5" /> Join</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Join a class</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <Input placeholder="Class code" value={joinForm.code}
                  onChange={(e) => setJoinForm({ ...joinForm, code: e.target.value.toUpperCase() })} />
                <Input placeholder="Your full name" value={joinForm.full_name}
                  onChange={(e) => setJoinForm({ ...joinForm, full_name: e.target.value })} />
              </div>
              <DialogFooter>
                <Button onClick={doJoin} disabled={busy}>{busy ? "Joining…" : "Join class"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 space-y-8">
        {isTeacher === null && <p className="text-sm text-muted-foreground">Loading…</p>}

        {isTeacher === false && (
          <div className="rounded-2xl border bg-card p-6 space-y-3">
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <GraduationCap className="h-5 w-5" /> Become a teacher
            </h2>
            <p className="text-sm text-muted-foreground">
              Register as a teacher to create your own classes and invite students with a code —
              even without a school.
            </p>
            <div className="flex gap-2 max-w-md">
              <Input placeholder="Your full name" value={name} onChange={(e) => setName(e.target.value)} />
              <Button onClick={doRegister} disabled={busy}>Register</Button>
            </div>
          </div>
        )}

        {isTeacher && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Classes you teach</h2>
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm"><Plus className="h-4 w-4 mr-1.5" /> New class</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Create a class</DialogTitle></DialogHeader>
                  <div className="space-y-3">
                    <div className="space-y-1.5"><Label>Name *</Label>
                      <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Class 10 — Science" /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Subject" />
                      <Input value={form.class_level} onChange={(e) => setForm({ ...form, class_level: e.target.value })} placeholder="Class level" />
                    </div>
                    <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Description (optional)" />
                  </div>
                  <DialogFooter>
                    <Button onClick={doCreate} disabled={busy}>{busy ? "Creating…" : "Create"}</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
            {teaching.length === 0 && <p className="text-sm text-muted-foreground">No classes yet. Create your first one.</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {teaching.map((c) => (
                <button key={c.id} onClick={() => navigate({ to: "/classes/$id", params: { id: c.id } })}
                  className="text-left rounded-2xl border bg-card p-5 hover:shadow-[var(--shadow-soft)] transition">
                  <div className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-primary" />
                    <p className="font-display font-semibold truncate">{c.name}</p></div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {c.subject && <Badge variant="secondary" className="rounded-full">{c.subject}</Badge>}
                    {c.class_level && <Badge variant="secondary" className="rounded-full">Class {c.class_level}</Badge>}
                    <span onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(c.join_code); toast.success("Code copied"); }}
                      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono hover:bg-muted">
                      {c.join_code} <Copy className="h-3 w-3" /></span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-4">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2"><Users className="h-5 w-5" /> Classes you're in</h2>
          {enrolled.length === 0 && <p className="text-sm text-muted-foreground">You haven't joined any class. Use the Join button with a code from your teacher.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {enrolled.map((c) => (
              <button key={c.id} onClick={() => navigate({ to: "/classes/$id", params: { id: c.id } })}
                className="text-left rounded-2xl border bg-card p-5 hover:shadow-[var(--shadow-soft)] transition">
                <div className="flex items-center gap-2"><GraduationCap className="h-5 w-5 text-primary" />
                  <p className="font-display font-semibold truncate">{c.name}</p></div>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {c.subject && <Badge variant="secondary" className="rounded-full">{c.subject}</Badge>}
                  {c.class_level && <Badge variant="secondary" className="rounded-full">Class {c.class_level}</Badge>}
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}