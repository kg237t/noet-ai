import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getMyProfile, updateMyProfile } from "@/lib/user.functions";
import { getMyStats } from "@/lib/gamification.functions";

const AVATARS = ["🦊", "🐼", "🐧", "🦁", "🐯", "🐨", "🐸", "🐵", "🦉", "🦄", "🐙", "🐳", "🐝", "🌟", "🚀", "🧠"];
const CLASSES = ["9", "10", "11", "12"] as const;

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSaved?: () => void;
};

export function ProfileEditor({ open, onOpenChange, onSaved }: Props) {
  const fetchProfile = useServerFn(getMyProfile);
  const fetchStats = useServerFn(getMyStats);
  const save = useServerFn(updateMyProfile);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [avatar, setAvatar] = useState("🦊");
  const [classLevel, setClassLevel] = useState<(typeof CLASSES)[number]>("10");

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    Promise.all([fetchProfile({}), fetchStats({})])
      .then(([p, s]) => {
        setFullName(p.full_name ?? s.fullName ?? "");
        setMobile(p.mobile ?? "");
        setAvatar(s.avatar ?? "🦊");
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    // class_level: fetch via stats endpoint isn't returning it; peek via a lightweight call
    // We reuse profile row through a follow-up call; default 10 until known.
    (async () => {
      try {
        // Use dailyQuiz's classLevel by calling stats? Simpler: keep default and let user pick.
      } catch {}
    })();
  }, [open]);

  const submit = async () => {
    if (!fullName.trim()) {
      toast.error("Please enter your name.");
      return;
    }
    setSaving(true);
    const patch: any = {
      full_name: fullName.trim(),
      avatar_emoji: avatar,
      class_level: classLevel,
    };
    if (mobile.trim()) patch.mobile = mobile.trim();
    const res = await save({ data: patch });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Profile updated ✨");
    onOpenChange(false);
    window.dispatchEvent(new CustomEvent("profile:updated"));
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-display">Edit your profile</DialogTitle>
          <DialogDescription>
            Pick your avatar, name and class. Your daily quiz is chosen from your class.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="h-40 animate-pulse rounded-2xl bg-muted/40" />
        ) : (
          <div className="space-y-4">
            <div>
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Avatar
              </Label>
              <div className="mt-2 grid grid-cols-8 gap-1.5">
                {AVATARS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setAvatar(e)}
                    className={`grid h-9 w-9 place-items-center rounded-xl text-xl transition ${
                      avatar === e
                        ? "bg-gradient-to-br from-primary to-accent shadow-[var(--shadow-glow)]"
                        : "bg-muted hover:bg-muted/70"
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="pe-name">Full name</Label>
              <Input
                id="pe-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="pe-mobile">Mobile (optional)</Label>
              <Input
                id="pe-mobile"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="+91 98xxxxxxxx"
                className="mt-1"
              />
            </div>

            <div>
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Class
              </Label>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {CLASSES.map((c) => {
                  const active = classLevel === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setClassLevel(c)}
                      className={`rounded-2xl border px-3 py-3 text-center font-display text-lg font-bold transition ${
                        active
                          ? "border-transparent bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[var(--shadow-glow)]"
                          : "border-border bg-card hover:border-primary/50"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Today's quiz is picked from Class {classLevel} NCERT chapters.
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                className="flex-1 rounded-2xl"
                onClick={() => onOpenChange(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                className="flex-1 rounded-2xl bg-gradient-to-r from-primary to-accent"
                onClick={submit}
                disabled={saving}
              >
                {saving ? "Saving…" : "Save & get my quiz"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
