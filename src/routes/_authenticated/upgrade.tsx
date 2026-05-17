import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, BadgeCheck, Copy, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";
import { submitPaymentRequest } from "@/lib/payments.functions";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/upgrade")({
  head: () => ({ meta: [{ title: "Upgrade to Premium · Noetrix" }] }),
  component: UpgradePage,
});

const UPI_ID = "9990960509@upi";
const HOLDER = "Kartik Gautam";
const AMOUNT = 199;

function UpgradePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const submit = useServerFn(submitPaymentRequest);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    email: user?.email ?? "",
    mobile: "",
    upi_txn_id: "",
  });
  const [file, setFile] = useState<File | null>(null);

  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
    `upi://pay?pa=${UPI_ID}&pn=${encodeURIComponent(HOLDER)}&am=${AMOUNT}&cu=INR`,
  )}`;

  const fileToBase64 = (f: File) =>
    new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => {
        const s = r.result as string;
        res(s.split(",")[1] ?? "");
      };
      r.onerror = rej;
      r.readAsDataURL(f);
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.full_name || !form.email || !form.mobile || !form.upi_txn_id) {
      toast.error("Please fill all fields");
      return;
    }
    setSubmitting(true);
    try {
      let payload: any = { ...form, amount_inr: AMOUNT };
      if (file) {
        if (file.size > 5 * 1024 * 1024) {
          toast.error("Screenshot must be under 5MB");
          setSubmitting(false);
          return;
        }
        payload.screenshot_base64 = await fileToBase64(file);
        payload.screenshot_mime = file.type;
      }
      const res = await submit({ data: payload });
      if (!res.ok) {
        toast.error(res.error);
        setSubmitting(false);
        return;
      }
      toast.success("Payment submitted! We'll verify and email your activation code shortly.");
      navigate({ to: "/" });
    } catch (err) {
      console.error(err);
      toast.error("Could not submit. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Toaster richColors position="top-center" />
      <header className="border-b border-border/60 bg-background/70 backdrop-blur-lg">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
            <BadgeCheck className="h-3.5 w-3.5" /> Noetrix Premium
          </span>
          <h1 className="mt-3 font-display text-3xl font-semibold">Upgrade to Premium</h1>
          <p className="mt-2 text-muted-foreground">
            ₹{AMOUNT}/month · 30 notes & 50 question papers per month · Priority generation
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border bg-card p-6">
            <h2 className="font-semibold">Step 1: Pay via UPI</h2>
            <p className="mt-1 text-sm text-muted-foreground">Scan the QR or use the UPI ID below.</p>
            <div className="mt-4 grid place-items-center">
              <img src={qrSrc} alt="UPI QR" className="rounded-xl border bg-white p-2" />
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2">
                <span className="text-muted-foreground">UPI ID</span>
                <button
                  className="flex items-center gap-1.5 font-mono font-semibold hover:text-primary"
                  onClick={() => {
                    navigator.clipboard.writeText(UPI_ID);
                    toast.success("UPI ID copied");
                  }}
                >
                  {UPI_ID} <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2">
                <span className="text-muted-foreground">Name</span>
                <span className="font-semibold">{HOLDER}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-semibold">₹{AMOUNT}</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="rounded-2xl border bg-card p-6 space-y-3">
            <h2 className="font-semibold">Step 2: Submit payment details</h2>
            <p className="text-sm text-muted-foreground">
              We verify within a few hours and email your activation code.
            </p>
            <div className="space-y-1.5">
              <Label>Full name</Label>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Mobile</Label>
              <Input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} placeholder="+91…" />
            </div>
            <div className="space-y-1.5">
              <Label>UPI Transaction ID</Label>
              <Input value={form.upi_txn_id} onChange={(e) => setForm({ ...form, upi_txn_id: e.target.value })} placeholder="From your UPI app" />
            </div>
            <div className="space-y-1.5">
              <Label>Screenshot (optional)</Label>
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground hover:border-primary/50">
                <Upload className="h-4 w-4" />
                {file ? file.name : "Upload payment screenshot"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>
            </div>
            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? "Submitting…" : "Submit for verification"}
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              Already have a code? <Link to="/activate" className="text-primary underline">Activate it here</Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
