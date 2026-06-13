import { cn } from "@/lib/utils";

export function Logo({ className, withWordmark = true }: { className?: string; withWordmark?: boolean }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary via-primary to-accent shadow-[var(--shadow-glow)]">
        <svg viewBox="0 0 32 32" className="h-6 w-6 text-white" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
          <path d="M8 6c1.5-1 4-1 6 0v20c-2-1-4.5-1-6 0V6z" fill="currentColor" opacity="0.95" />
          <path d="M24 6c-1.5-1-4-1-6 0v20c2-1 4.5-1 6 0V6z" fill="currentColor" opacity="0.7" />
          <circle cx="16" cy="6" r="2.4" fill="currentColor" />
        </svg>
        <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full bg-accent ring-2 ring-background" />
      </div>
      {withWordmark && (
        <div className="leading-tight">
          <p className="font-display text-lg font-bold tracking-tight">Noetrix</p>
          <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            Learn · Streak · Level up
          </p>
        </div>
      )}
    </div>
  );
}
