import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { BookOpenCheck, Mail, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/sonner";
import { supabase } from "@/integrations/supabase/client";


export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in · Noetrix" }] }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/" });
    });
  }, [navigate]);

  const google = async () => {
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) {
      toast.error("Google sign-in failed", { description: error.message });
      setBusy(false);
    }
    // On success the browser is redirected to Google.
  };


  const submit = async (mode: "in" | "up") => {
    setBusy(true);
    const fn =
      mode === "in"
        ? supabase.auth.signInWithPassword({ email, password })
        : supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: window.location.origin },
          });
    const { error } = await fn;
    setBusy(false);
    if (error) return toast.error(error.message);
    if (mode === "up") toast.success("Check your email to confirm your account.");
    else {
      toast.success("Signed in");
      navigate({ to: "/" });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--gradient-soft)] dark:bg-background flex items-center justify-center px-4">
      <Toaster richColors position="top-center" />
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center justify-center gap-2.5 mb-6">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[var(--shadow-glow)]">
            <BookOpenCheck className="h-5 w-5" />
          </div>
          <p className="font-display text-2xl font-semibold">Noetrix</p>
        </Link>
        <div className="rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)]">
          <h1 className="font-display text-2xl font-semibold text-center">Welcome back</h1>
          <p className="mt-1 text-center text-sm text-muted-foreground">
            Save notes, build your library, ace your boards.
          </p>

          <Button
            onClick={google}
            disabled={busy}
            variant="outline"
            className="mt-5 w-full rounded-xl"
          >
            <svg className="mr-2 h-4 w-4" viewBox="0 0 48 48">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.3-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.4-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.7l6.2 5.2C40.1 36.4 44 30.7 44 24c0-1.3-.1-2.3-.4-3.5z" />
            </svg>
            Continue with Google
          </Button>

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> or email <div className="h-px flex-1 bg-border" />
          </div>

          <Tabs defaultValue="in">
            <TabsList className="grid grid-cols-2 rounded-xl">
              <TabsTrigger value="in" className="rounded-lg">Sign in</TabsTrigger>
              <TabsTrigger value="up" className="rounded-lg">Sign up</TabsTrigger>
            </TabsList>
            {(["in", "up"] as const).map((m) => (
              <TabsContent key={m} value={m} className="space-y-3 mt-4">
                <div className="space-y-1.5">
                  <Label className="text-xs"><Mail className="inline h-3 w-3 mr-1" /> Email</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="rounded-xl" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs"><Lock className="inline h-3 w-3 mr-1" /> Password</Label>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="rounded-xl" />
                </div>
                <Button
                  className="w-full rounded-xl"
                  disabled={busy || !email || password.length < 6}
                  onClick={() => submit(m)}
                >
                  {m === "in" ? "Sign in" : "Create account"}
                </Button>
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </div>
    </div>
  );
}
