import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpenCheck, ArrowLeft, ExternalLink, Handshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AuthButton } from "@/components/AuthButton";
import { listPublicPartners } from "@/lib/partners.functions";

export const Route = createFileRoute("/partners")({
  head: () => ({
    meta: [
      { title: "Partnership Program · Noetrix" },
      {
        name: "description",
        content:
          "Meet the schools, educators and organisations partnered with Noetrix to bring better AI-powered study tools to students.",
      },
      { property: "og:title", content: "Partnership Program · Noetrix" },
      {
        property: "og:description",
        content: "Organisations and educators partnered with Noetrix.",
      },
    ],
  }),
  component: PartnersPage,
});

type Partner = {
  id: string;
  name: string;
  tagline: string | null;
  description: string | null;
  website_url: string | null;
  logo_url: string | null;
};

function PartnersPage() {
  const [partners, setPartners] = useState<Partner[] | null>(null);

  useEffect(() => {
    listPublicPartners()
      .then((r) => setPartners(r.ok ? (r.partners as Partner[]) : []))
      .catch(() => setPartners([]));
  }, []);

  return (
    <div className="min-h-screen bg-[var(--gradient-soft)] dark:bg-background">
      <header className="sticky top-0 z-30 border-b border-border/60 bg-background/70 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[var(--shadow-glow)]">
              <BookOpenCheck className="h-5 w-5" />
            </div>
            <p className="font-display text-lg font-semibold">Noetrix</p>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <AuthButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <Button asChild variant="ghost" size="sm" className="rounded-full mb-6">
          <Link to="/">
            <ArrowLeft className="h-4 w-4 mr-1" /> Home
          </Link>
        </Button>

        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
            <Handshake className="h-3.5 w-3.5" /> Partnership Program
          </span>
          <h1 className="mt-5 font-display text-4xl font-semibold tracking-tight">
            Partnered with Noetrix
          </h1>
          <p className="mt-3 text-muted-foreground">
            The schools, educators and organisations helping us bring better AI study tools to
            students everywhere.
          </p>
        </div>

        <div className="mt-12">
          {partners === null && (
            <p className="text-center text-sm text-muted-foreground">Loading partners…</p>
          )}
          {partners?.length === 0 && (
            <div className="mx-auto max-w-md rounded-3xl border bg-card p-10 text-center shadow-[var(--shadow-soft)]">
              <Handshake className="mx-auto h-10 w-10 text-muted-foreground/60" />
              <p className="mt-3 text-muted-foreground">
                We're building our partner network. Want to partner with Noetrix? Reach out!
              </p>
            </div>
          )}
          {partners && partners.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {partners.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col rounded-3xl border bg-card p-6 shadow-[var(--shadow-soft)] transition hover:shadow-[var(--shadow-glow)]"
                >
                  <div className="flex items-center gap-3">
                    {p.logo_url ? (
                      <img
                        src={p.logo_url}
                        alt={`${p.name} logo`}
                        className="h-12 w-12 rounded-xl object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 font-display text-lg font-semibold text-primary">
                        {p.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-display font-semibold truncate">{p.name}</p>
                      {p.tagline && (
                        <p className="text-xs text-muted-foreground truncate">{p.tagline}</p>
                      )}
                    </div>
                  </div>
                  {p.description && (
                    <p className="mt-4 flex-1 text-sm text-muted-foreground">{p.description}</p>
                  )}
                  {p.website_url && (
                    <a
                      href={p.website_url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                    >
                      Visit website <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}