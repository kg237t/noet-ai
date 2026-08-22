import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Signing you in · Noetrix" },
      { name: "description", content: "Completing your Noetrix sign-in." },
      { property: "og:title", content: "Signing you in · Noetrix" },
      { property: "og:description", content: "Completing your Noetrix sign-in." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthCallback,
});

function AuthCallback() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let done = false;
    const finish = (path: string) => {
      if (done) return;
      done = true;
      let dest = path;
      try {
        const saved = sessionStorage.getItem("noetrix:after-login");
        sessionStorage.removeItem("noetrix:after-login");
        if (saved && saved.startsWith("/") && !saved.startsWith("//")) dest = saved;
      } catch {
        /* ignore */
      }
      navigate({ to: dest, replace: true });
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) finish("/");
    });

    supabase.auth.getSession().then(({ data, error: e }) => {
      if (data.session) finish("/");
      else if (e) setError(e.message);
    });

    const timer = setTimeout(() => {
      if (!done) setError("Sign-in timed out. Please try again.");
    }, 10000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timer);
    };
  }, [navigate]);

  return (
    <main className="min-h-screen grid place-items-center px-4 text-center">
      {error ? (
        <div className="space-y-3">
          <h1 className="font-display text-xl font-semibold">Sign-in failed</h1>
          <p className="text-sm text-muted-foreground">{error}</p>
          <a href="/login" className="text-sm underline">Back to sign in</a>
        </div>
      ) : (
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-sm">Signing you in…</span>
        </div>
      )}
    </main>
  );
}
