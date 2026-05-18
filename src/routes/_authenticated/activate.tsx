import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { redeemActivationCode } from "@/lib/payments.functions";

export const Route = createFileRoute("/_authenticated/activate")({
  head: () => ({ meta: [{ title: "Activate code · Noetrix" }] }),
  validateSearch: (s: Record<string, unknown>) =>
    z.object({ code: z.string().optional() }).parse(s),
  component: ActivatePage,
});

function ActivatePage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const redeem = useServerFn(redeemActivationCode);
  const [code, setCode] = useState(search.code?.toUpperCase() ?? "");
  const [busy, setBusy] = useState(false);
  const autoRan = useRef(false);

  const doRedeem = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setBusy(true);
    const res = await redeem({ data: { code: trimmed } });
    setBusy(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Premium activated until ${new Date(res.expires_at).toLocaleDateString()}!`);
    setTimeout(() => navigate({ to: "/" }), 1200);
  };

  // Auto-submit when ?code= is present
  useEffect(() => {
    if (autoRan.current) return;
    if (search.code && search.code.trim()) {
      autoRan.current = true;
      doRedeem(search.code);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doRedeem(code);
  };

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-2xl items-center px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-md px-4 py-16">
        <div className="text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
            <KeyRound className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-semibold">Activate Premium</h1>
          <p className="mt-2 text-muted-foreground">Enter the code we emailed you.</p>
        </div>
        <form onSubmit={onSubmit} className="mt-8 rounded-2xl border bg-card p-6 space-y-4">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="NOE-XXXX-XXXX"
            className="text-center font-mono text-lg tracking-widest"
          />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Activating…" : "Activate"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Don't have a code? <Link to="/upgrade" className="text-primary underline">Get Premium</Link>
          </p>
        </form>
      </main>
    </div>
  );
}
