import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, Check, X, Copy, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/sonner";
import {
  amIAdmin, adminListUsers, adminListPaymentRequests,
  adminApprovePayment, adminRejectPayment,
  adminListCodes, adminCreateCode, adminRevokeCode,
  adminNcertCacheStatus, adminNcertPrecacheBatch, adminNcertPrecacheUrl,
} from "@/lib/admin.functions";
import {
  adminListPartners, adminCreatePartner, adminUpdatePartner, adminDeletePartner,
} from "@/lib/partners.functions";
import { Input } from "@/components/ui/input";
import { NCERT_LIBRARY } from "@/data/ncert";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin · Noetrix" }] }),
  component: AdminPage,
});

function AdminPage() {
  const checkAdmin = useServerFn(amIAdmin);
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    checkAdmin({}).then((r) => setAllowed(r.isAdmin)).catch(() => setAllowed(false));
  }, []);

  if (allowed === null) return <div className="p-10 text-center text-muted-foreground">Loading…</div>;
  if (!allowed) {
    return (
      <div className="min-h-screen grid place-items-center p-10 text-center">
        <div>
          <h1 className="font-display text-2xl font-semibold">Not authorised</h1>
          <p className="text-muted-foreground mt-2">You don't have admin access.</p>
          <Link to="/" className="text-primary underline mt-4 inline-block">Go home</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b">
        <div className="mx-auto max-w-6xl flex items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <h1 className="font-semibold">Admin Dashboard</h1>
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/schools">Schools</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Tabs defaultValue="payments">
          <TabsList>
            <TabsTrigger value="payments">Payment requests</TabsTrigger>
            <TabsTrigger value="codes">Activation codes</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="ncert">NCERT cache</TabsTrigger>
            <TabsTrigger value="partners">Partners</TabsTrigger>
          </TabsList>
          <TabsContent value="payments"><PaymentsTab /></TabsContent>
          <TabsContent value="codes"><CodesTab /></TabsContent>
          <TabsContent value="users"><UsersTab /></TabsContent>
          <TabsContent value="ncert"><NcertTab /></TabsContent>
          <TabsContent value="partners"><PartnersTab /></TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

type PartnerRow = {
  id: string; name: string; tagline: string | null; description: string | null;
  website_url: string | null; logo_url: string | null; sort_order: number; is_active: boolean;
};

function PartnersTab() {
  const list = useServerFn(adminListPartners);
  const create = useServerFn(adminCreatePartner);
  const update = useServerFn(adminUpdatePartner);
  const del = useServerFn(adminDeletePartner);
  const [rows, setRows] = useState<PartnerRow[] | null>(null);
  const [form, setForm] = useState({ name: "", tagline: "", description: "", website_url: "", logo_url: "" });
  const [busy, setBusy] = useState(false);

  const load = () => list({}).then((r) => setRows(r.partners as PartnerRow[])).catch(() => setRows([]));
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!form.name.trim()) { toast.error("Name is required"); return; }
    setBusy(true);
    try {
      const r = await create({ data: {
        name: form.name.trim(),
        tagline: form.tagline || null,
        description: form.description || null,
        website_url: form.website_url || null,
        logo_url: form.logo_url || null,
        sort_order: 0,
        is_active: true,
      } });
      if (r.ok) { toast.success("Partner added"); setForm({ name: "", tagline: "", description: "", website_url: "", logo_url: "" }); load(); }
      else toast.error(r.error);
    } finally { setBusy(false); }
  };

  const toggleActive = async (p: PartnerRow) => {
    const r = await update({ data: { id: p.id, is_active: !p.is_active } });
    if (r.ok) load(); else toast.error(r.error);
  };

  const remove = async (id: string) => {
    const r = await del({ data: { id } });
    if (r.ok) { toast.success("Removed"); load(); } else toast.error(r.error);
  };

  return (
    <div className="mt-6 space-y-6">
      <div className="rounded-2xl border bg-card p-5 space-y-3">
        <h3 className="font-semibold">Add partner</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input placeholder="Tagline" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
          <Input placeholder="Website URL" value={form.website_url} onChange={(e) => setForm({ ...form, website_url: e.target.value })} />
          <Input placeholder="Logo URL" value={form.logo_url} onChange={(e) => setForm({ ...form, logo_url: e.target.value })} />
        </div>
        <Input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <Button onClick={add} disabled={busy}><Plus className="h-4 w-4 mr-1.5" /> Add partner</Button>
      </div>
      <div className="space-y-2">
        {rows === null && <p className="text-sm text-muted-foreground">Loading…</p>}
        {rows?.length === 0 && <p className="text-sm text-muted-foreground">No partners yet.</p>}
        {rows?.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-xl border bg-card p-4">
            <div className="min-w-0">
              <p className="font-medium truncate">{p.name} {!p.is_active && <span className="text-xs text-muted-foreground">(hidden)</span>}</p>
              {p.tagline && <p className="text-xs text-muted-foreground truncate">{p.tagline}</p>}
            </div>
            <div className="flex gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={() => toggleActive(p)}>{p.is_active ? "Hide" : "Show"}</Button>
              <Button variant="ghost" size="icon" onClick={() => remove(p.id)} className="text-muted-foreground hover:text-destructive"><X className="h-4 w-4" /></Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function NcertTab() {
  const status = useServerFn(adminNcertCacheStatus);
  const batch = useServerFn(adminNcertPrecacheBatch);
  const cacheOne = useServerFn(adminNcertPrecacheUrl);
  const [s, setS] = useState<any>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [cls, setCls] = useState("10");
  const [streamName, setStreamName] = useState("");
  const [subj, setSubj] = useState("");
  const [pickedChapter, setPickedChapter] = useState("");
  const [single, setSingle] = useState(false);

  const classObj = NCERT_LIBRARY.find((c) => c.classLevel === cls);
  const streams = classObj?.streams ?? [];
  const hasStreams = streams.some((s) => s.stream);
  const activeStream = hasStreams
    ? streams.find((s) => s.stream === streamName) ?? streams[0]
    : streams[0];
  const subjects = activeStream?.subjects ?? [];
  const activeSubject = subjects.find((s) => s.subject === subj) ?? subjects[0];

  const refresh = () => status({}).then(setS).catch(console.error);
  useEffect(() => { refresh(); }, []);

  const runFor = async (classLevel?: "9" | "10" | "11" | "12") => {
    const label = classLevel ? `Class ${classLevel}` : "All classes";
    setRunning(label);
    setLog((l) => [`▶ Starting pre-cache for ${label}…`, ...l]);
    try {
      // Loop batches until done or 25 rounds (≈200 chapters)
      for (let i = 0; i < 25; i++) {
        const r = await batch({ data: { classLevel, limit: 8 } });
        setLog((l) => [
          `Batch ${i + 1}: cached ${r.ok}, failed ${r.failed}, remaining ${r.remaining}`,
          ...l,
        ]);
        if (r.remaining <= 0) break;
        if (r.ok === 0 && r.failed > 0) {
          setLog((l) => ["⚠ Stopping — NCERT may be rate-limiting. Try again later.", ...l]);
          break;
        }
      }
      toast.success(`Done for ${label}`);
    } catch (e: any) {
      toast.error(e?.message ?? "Pre-cache failed");
    } finally {
      setRunning(null);
      refresh();
    }
  };

  return (
    <div className="mt-4 space-y-4">
      <div className="rounded-xl border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          Pre-fetches all NCERT chapter PDFs from classes 9–12 into our cloud cache. Once cached,
          the app serves them instantly without hitting ncert.nic.in.
        </p>
        {s && (
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2 text-sm">
            <div className="rounded-lg bg-muted/40 p-3">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="font-semibold">{s.cached} / {s.total}</p>
            </div>
            {(["9", "10", "11", "12"] as const).map((c) => (
              <div key={c} className="rounded-lg bg-muted/40 p-3">
                <p className="text-xs text-muted-foreground">Class {c}</p>
                <p className="font-semibold">{s.perClass?.[c]?.cached ?? 0} / {s.perClass?.[c]?.total ?? 0}</p>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" disabled={!!running} onClick={() => runFor()}>
            {running === "All classes" ? "Running…" : "Pre-cache all (9–12)"}
          </Button>
          {(["9", "10", "11", "12"] as const).map((c) => (
            <Button key={c} size="sm" variant="outline" disabled={!!running}
              onClick={() => runFor(c)}>
              {running === `Class ${c}` ? "Running…" : `Class ${c}`}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={refresh}>Refresh status</Button>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-4 space-y-3">
        <div>
          <p className="font-semibold">Pre-cache a specific chapter</p>
          <p className="text-xs text-muted-foreground">
            Useful when bulk pre-cache reports failures — pick the chapter and retry just that PDF.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Select value={cls} onValueChange={(v) => { setCls(v); setStreamName(""); setSubj(""); setPickedChapter(""); }}>
            <SelectTrigger><SelectValue placeholder="Class" /></SelectTrigger>
            <SelectContent>
              {NCERT_LIBRARY.map((c) => (
                <SelectItem key={c.classLevel} value={c.classLevel}>Class {c.classLevel}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasStreams && (
            <Select value={streamName || streams[0]?.stream || ""} onValueChange={(v) => { setStreamName(v); setSubj(""); setPickedChapter(""); }}>
              <SelectTrigger><SelectValue placeholder="Stream" /></SelectTrigger>
              <SelectContent>
                {streams.map((st) => (
                  <SelectItem key={st.stream} value={st.stream!}>{st.stream}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={subj || subjects[0]?.subject || ""} onValueChange={(v) => { setSubj(v); setPickedChapter(""); }}>
            <SelectTrigger><SelectValue placeholder="Subject" /></SelectTrigger>
            <SelectContent>
              {subjects.map((sb) => (
                <SelectItem key={sb.subject} value={sb.subject}>{sb.subject}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={pickedChapter} onValueChange={setPickedChapter}>
            <SelectTrigger><SelectValue placeholder="Chapter" /></SelectTrigger>
            <SelectContent>
              {(activeSubject?.chapters ?? []).map((ch) => (
                <SelectItem key={ch.url} value={ch.url}>Ch {ch.num}. {ch.title}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button size="sm" disabled={!pickedChapter || single} onClick={async () => {
          setSingle(true);
          setLog((l) => [`▶ Caching ${pickedChapter}…`, ...l]);
          try {
            const r = await cacheOne({ data: { url: pickedChapter } });
            if (r.ok) {
              setLog((l) => [`✓ ${r.cached ? "Already cached" : `Cached ${r.size} bytes`}`, ...l]);
              toast.success(r.cached ? "Already in cache" : "Chapter cached");
              refresh();
            } else {
              setLog((l) => [`✗ ${r.error}`, ...l]);
              toast.error(r.error);
            }
          } catch (e: any) {
            toast.error(e?.message ?? "Failed");
          } finally {
            setSingle(false);
          }
        }}>
          {single ? "Caching…" : "Cache this chapter"}
        </Button>
      </div>

      {log.length > 0 && (
        <div className="rounded-xl border bg-card p-3 max-h-72 overflow-auto">
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Activity</p>
          {log.map((line, i) => (
            <p key={i} className="text-xs font-mono py-0.5">{line}</p>
          ))}
        </div>
      )}
    </div>
  );
}

function PaymentsTab() {
  const list = useServerFn(adminListPaymentRequests);
  const approve = useServerFn(adminApprovePayment);
  const reject = useServerFn(adminRejectPayment);
  const [items, setItems] = useState<any[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const load = () => list({}).then((r) => setItems(r.requests)).catch(console.error);
  useEffect(() => { load(); }, []);

  return (
    <div className="mt-4 space-y-3">
      {items.length === 0 && <p className="text-muted-foreground text-sm">No requests yet.</p>}
      {items.map((r) => (
        <div key={r.id} className="rounded-xl border bg-card p-4">
          <div className="flex justify-between items-start gap-4 flex-wrap">
            <div>
              <p className="font-semibold">{r.full_name} <span className="text-xs text-muted-foreground">({r.status})</span></p>
              <p className="text-sm text-muted-foreground">{r.email} · {r.mobile}</p>
              <p className="text-sm">UPI Txn: <span className="font-mono">{r.upi_txn_id}</span> · ₹{r.amount_inr}</p>
              <p className="text-xs text-muted-foreground mt-1">{new Date(r.created_at).toLocaleString()}</p>
              {r.screenshot_url && (
                <a href={r.screenshot_url} target="_blank" rel="noreferrer" className="text-primary text-sm underline mt-1 inline-block">View screenshot</a>
              )}
              {r.admin_notes && <p className="text-xs mt-1">Note: {r.admin_notes}</p>}
            </div>
            {r.status === "pending" && (
              <div className="flex gap-2">
                <Button size="sm" disabled={busy === r.id} onClick={async () => {
                  setBusy(r.id);
                  const res = await approve({ data: { request_id: r.id, plan: "premium", duration_days: 30 } });
                  setBusy(null);
                  if (res.ok) { toast.success(`Approved! Code: ${res.code}`); load(); }
                  else toast.error(res.error);
                }}>
                  <Check className="h-4 w-4 mr-1" /> Approve
                </Button>
                <Button size="sm" variant="outline" disabled={busy === r.id} onClick={async () => {
                  setBusy(r.id);
                  const res = await reject({ data: { request_id: r.id, notes: "Payment not verified" } });
                  setBusy(null);
                  if (res.ok) { toast.success("Rejected"); load(); }
                  else toast.error(res.error);
                }}>
                  <X className="h-4 w-4 mr-1" /> Reject
                </Button>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function CodesTab() {
  const list = useServerFn(adminListCodes);
  const create = useServerFn(adminCreateCode);
  const revoke = useServerFn(adminRevokeCode);
  const [items, setItems] = useState<any[]>([]);
  const load = () => list({}).then((r) => setItems(r.codes)).catch(console.error);
  useEffect(() => { load(); }, []);

  return (
    <div className="mt-4 space-y-3">
      <div className="flex gap-2">
        <Button size="sm" onClick={async () => {
          const res = await create({ data: { plan: "premium", duration_days: 30 } });
          if (res.ok) { toast.success(`Created: ${res.code.code}`); load(); }
          else toast.error(res.error);
        }}><Plus className="h-4 w-4 mr-1" /> New Premium code (30d)</Button>
        <Button size="sm" variant="outline" onClick={async () => {
          const res = await create({ data: { plan: "unlimited", duration_days: 3650 } });
          if (res.ok) { toast.success(`Created: ${res.code.code}`); load(); }
          else toast.error(res.error);
        }}>+ Unlimited code (10y)</Button>
      </div>
      <div className="rounded-xl border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr><th className="text-left p-2">Code</th><th className="text-left p-2">Plan</th><th className="text-left p-2">Days</th><th className="text-left p-2">Status</th><th className="text-left p-2">Used by</th><th></th></tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.id} className="border-t">
                <td className="p-2 font-mono">
                  <button onClick={() => { navigator.clipboard.writeText(c.code); toast.success("Copied"); }} className="hover:text-primary flex items-center gap-1">
                    {c.code} <Copy className="h-3 w-3" />
                  </button>
                </td>
                <td className="p-2">{c.plan}</td>
                <td className="p-2">{c.duration_days}</td>
                <td className="p-2"><span className={c.status === "unused" ? "text-green-600" : "text-muted-foreground"}>{c.status}</span></td>
                <td className="p-2 text-xs text-muted-foreground">{c.used_by ? c.used_by.slice(0, 8) : "—"}</td>
                <td className="p-2">
                  {c.status === "unused" && (
                    <Button size="sm" variant="ghost" onClick={async () => {
                      const r = await revoke({ data: { id: c.id } });
                      if (r.ok) { toast.success("Revoked"); load(); } else toast.error(r.error);
                    }}>Revoke</Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function UsersTab() {
  const list = useServerFn(adminListUsers);
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => { list({}).then((r) => setItems(r.users)).catch(console.error); }, []);
  return (
    <div className="mt-4 rounded-xl border bg-card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-muted/40">
          <tr><th className="text-left p-2">Email</th><th className="text-left p-2">Name</th><th className="text-left p-2">Mobile</th><th className="text-left p-2">Plan</th><th className="text-left p-2">Notes</th><th className="text-left p-2">Papers</th><th className="text-left p-2">Premium until</th></tr>
        </thead>
        <tbody>
          {items.map((u) => (
            <tr key={u.user_id} className="border-t">
              <td className="p-2">{u.email}</td>
              <td className="p-2">{u.full_name ?? "—"}</td>
              <td className="p-2">{u.mobile ?? "—"}</td>
              <td className="p-2"><span className={u.plan !== "free" ? "text-primary font-semibold" : ""}>{u.plan}</span></td>
              <td className="p-2">{u.notes_used_this_month}</td>
              <td className="p-2">{u.papers_used_this_month}</td>
              <td className="p-2 text-xs">{u.premium_expires_at ? new Date(u.premium_expires_at).toLocaleDateString() : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
