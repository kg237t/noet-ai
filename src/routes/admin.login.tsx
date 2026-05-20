import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Shield, Mail, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { amIAdmin, bootstrapAdminAccount } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/login")({
  head: () => ({ meta: [{ title: "Admin sign-in · Noetrix" }] }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const navigate = useNavigate();
  const checkAdmin = useServerFn(amIAdmin);
  const bootstrapAdmin = useServerFn(bootstrapAdminAccount);
  const [email, setEmail] = useState("kartikgautam626@gmail.com");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      try {
        const r = await checkAdmin({});
        if (r.isAdmin) navigate({ to: "/admin" });
      } catch (err) {
        console.warn("Admin session check failed", err);
      }
    });
  }, [checkAdmin, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const prepared = await bootstrapAdmin({ data: { email, password } });
      if (!prepared.ok) throw new Error(prepared.error);

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      const r = await checkAdmin({});
      if (!r.isAdmin) {
        toast.error("This account doesn't have admin access.");
        await supabase.auth.signOut();
        setBusy(false);
        return;
      }
      toast.success("Signed in as admin");
      navigate({ to: "/admin" });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center bg-[var(--gradient-soft)] dark:bg-background px-4">
      <Toaster richColors position="top-center" />
      <div className="w-full max-w-md rounded-3xl border bg-card p-8 shadow-[var(--shadow-soft)]">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-semibold">Admin sign-in</h1>
            <p className="text-xs text-muted-foreground">Restricted area</p>
          </div>
        </div>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pwd">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="pwd"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in to admin"}
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Not an admin?{" "}
          <Link to="/" className="text-primary underline">
            Go home
          </Link>
        </p>
      </div>
    </div>
  );
}
