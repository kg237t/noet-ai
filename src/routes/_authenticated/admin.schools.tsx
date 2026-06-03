import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Plus, Building2, Users, GraduationCap, Copy, Power, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { amIAdmin } from "@/lib/admin.functions";
import {
  listSchools, createSchool, setSchoolStatus, deleteSchool, createSchoolAdmin,
} from "@/lib/schools.functions";

export const Route = createFileRoute("/_authenticated/admin/schools")({
  head: () => ({ meta: [{ title: "Schools · Super Admin · Noetrix" }] }),
  component: SchoolsPage,
});

type School = {
  id: string; name: string; code: string; kind: string; status: string; plan: string;
  principal_name: string | null; contact_email: string | null; city: string | null;
  counts: { teachers: number; students: number; admins: number };
};

function SchoolsPage() {
  const checkAdmin = useServerFn(amIAdmin);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const list = useServerFn(listSchools);
  const create = useServerFn(createSchool);
  const setStatus = useServerFn(setSchoolStatus);
  const del = useServerFn(deleteSchool);
  const makeAdmin = useServerFn(createSchoolAdmin);

  const [schools, setSchools] = useState<School[] | null>(null);
  const [form, setForm] = useState({ name: "", kind: "school", principal_name: "", contact_email: "", contact_phone: "", city: "" });
  const [creating, setCreating] = useState(false);
  const [adminForm, setAdminForm] = useState<{ institution_id: string; email: string; password: string; full_name: string } | null>(null);
  const [savingAdmin, setSavingAdmin] = useState(false);

  useEffect(() => { checkAdmin({}).then((r) => setAllowed(r.isAdmin)).catch(() => setAllowed(false)); }, []);
  const load = () => list({}).then((r) => setSchools(r.schools as School[])).catch(() => setSchools([]));
  useEffect(() => { if (allowed) load(); }, [allowed]);

  if (allowed === null) return <div className="p-10 text-center text-muted-foreground">Loading…</div>;
  if (!allowed) return (
    <div className="min-h-screen grid place-items-center p-10 text-center">
      <div>
        <h1 className="font-display text-2xl font-semibold">Not authorised</h1>
        <Link to="/" className="text-primary underline mt-4 inline-block">Go home</Link>
      </div>
    </div>
  );

  const addSchool = async () => {
    if (form.name.trim().length < 2) { toast.error("Enter a school name"); return; }
    setCreating(true);
    try {
      const r = await create({ data: { ...form, kind: form.kind as "school" | "institute", plan: "standard" } });
      if (r.ok) {
        toast.success(`Created · code ${r.school.code}`);
        setForm({ name: "", kind: "school", principal_name: "", contact_email: "", contact_phone: "", city: "" });
        load();
      } else toast.error(r.error);
    } finally { setCreating(false); }
  };

  const toggle = async (s: School) => {
    const next = s.status === "active" ? "suspended" : "active";
    const r = await setStatus({ data: { id: s.id, status: next } });
    if (r.ok) load(); else toast.error(r.error);
  };

  const removeSchool = async (id: string) => {
    if (!confirm("Delete this school and all its members? This cannot be undone.")) return;
    const r = await del({ data: { id } });
    if (r.ok) { toast.success("Deleted"); load(); } else toast.error(r.error);
  };

  const submitAdmin = async () => {
    if (!adminForm) return;
    setSavingAdmin(true);
    try {
      const r = await makeAdmin({ data: adminForm });
      if (r.ok) { toast.success("School admin created"); setAdminForm(null); load(); }
      else toast.error(r.error);
    } finally { setSavingAdmin(false); }
  };

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b">
        <div className="mx-auto max-w-6xl flex items-center justify-between px-4 py-3">
          <Link to="/admin" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Admin
          </Link>
          <h1 className="font-semibold">Schools & Institutions</h1>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 space-y-8">
        <div className="rounded-2xl border bg-card p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold flex items-center gap-2"><Plus className="h-5 w-5" /> Add school / institute</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Delhi Public School, Noida" />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="school">School</SelectItem>
                  <SelectItem value="institute">Institute</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Input value={form.principal_name} onChange={(e) => setForm({ ...form, principal_name: e.target.value })} placeholder="Principal name" />
            <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" />
            <Input value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} placeholder="Contact email" />
            <Input value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} placeholder="Contact phone" />
          </div>
          <Button onClick={addSchool} disabled={creating}>
            {creating ? "Creating…" : "Create school"}
          </Button>
        </div>

        <div className="space-y-3">
          {schools === null && <p className="text-sm text-muted-foreground">Loading…</p>}
          {schools?.length === 0 && <p className="text-sm text-muted-foreground">No schools yet. Add your first partner above.</p>}
          {schools?.map((s) => (
            <div key={s.id} className="rounded-2xl border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-5 w-5 text-primary shrink-0" />
                    <p className="font-display font-semibold truncate">{s.name}</p>
                    <Badge variant={s.status === "active" ? "default" : "secondary"} className="rounded-full">
                      {s.status}
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <button
                      onClick={() => { navigator.clipboard.writeText(s.code); toast.success("Code copied"); }}
                      className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono hover:bg-muted"
                    >
                      {s.code} <Copy className="h-3 w-3" />
                    </button>
                    <span className="capitalize">{s.kind}</span>
                    {s.city && <span>· {s.city}</span>}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-3 text-sm">
                    <span className="inline-flex items-center gap-1"><Users className="h-4 w-4 text-muted-foreground" /> {s.counts.teachers} teachers</span>
                    <span className="inline-flex items-center gap-1"><GraduationCap className="h-4 w-4 text-muted-foreground" /> {s.counts.students} students</span>
                    <span className="inline-flex items-center gap-1"><UserPlus className="h-4 w-4 text-muted-foreground" /> {s.counts.admins} admins</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Dialog open={adminForm?.institution_id === s.id} onOpenChange={(o) => setAdminForm(o ? { institution_id: s.id, email: "", password: "", full_name: "" } : null)}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm"><UserPlus className="h-4 w-4 mr-1.5" /> Add admin</Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader><DialogTitle>Create school admin for {s.name}</DialogTitle></DialogHeader>
                      {adminForm && (
                        <div className="space-y-3">
                          <Input placeholder="Full name" value={adminForm.full_name} onChange={(e) => setAdminForm({ ...adminForm, full_name: e.target.value })} />
                          <Input placeholder="Email" type="email" value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} />
                          <Input placeholder="Password (min 8 chars)" value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} />
                        </div>
                      )}
                      <DialogFooter>
                        <Button onClick={submitAdmin} disabled={savingAdmin}>{savingAdmin ? "Saving…" : "Create admin"}</Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                  <Button variant="outline" size="sm" onClick={() => toggle(s)}>
                    <Power className="h-4 w-4 mr-1.5" /> {s.status === "active" ? "Suspend" : "Activate"}
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => removeSchool(s.id)} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
