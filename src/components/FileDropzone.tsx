import { useCallback, useState } from "react";
import { Upload, FileText, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

type Props = {
  onFile: (file: File) => void;
  disabled?: boolean;
  status?: { phase: "idle" | "extracting" | "generating"; message?: string };
};

export function FileDropzone({ onFile, disabled, status }: Props) {
  const [over, setOver] = useState(false);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setOver(false);
      if (disabled) return;
      const f = e.dataTransfer.files?.[0];
      if (f && f.type === "application/pdf") onFile(f);
    },
    [onFile, disabled],
  );

  const busy = status && status.phase !== "idle";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          "relative flex cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed bg-card px-6 py-16 text-center shadow-[var(--shadow-soft)] transition-all",
          over ? "border-primary bg-primary/5 scale-[1.01]" : "border-border hover:border-primary/50",
          disabled && "pointer-events-none opacity-60",
        )}
      >
        <input
          type="file"
          accept="application/pdf"
          className="sr-only"
          disabled={disabled}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
          }}
        />
        <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-primary/15 to-accent/30 text-primary">
          {busy ? (
            <Loader2 className="h-7 w-7 animate-spin" />
          ) : (
            <Upload className="h-7 w-7" />
          )}
        </div>
        <h3 className="font-display text-2xl font-semibold tracking-tight">
          {busy ? status?.message ?? "Working…" : "Drop your NCERT PDF here"}
        </h3>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          {busy
            ? "This usually takes 20–60 seconds depending on chapter length."
            : "Or click to browse. Digital PDFs in English or Hindi work best."}
        </p>
        {!busy && (
          <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-1.5 text-xs font-medium text-secondary-foreground">
            <FileText className="h-3.5 w-3.5" /> PDF · up to ~200 pages
          </div>
        )}
      </label>
    </motion.div>
  );
}
