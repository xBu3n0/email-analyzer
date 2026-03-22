import { cn } from "@/lib/utils";

interface StatusChipProps {
  label: string;
  value: string;
  toneClassName?: string;
}

export function StatusChip({ label, value, toneClassName }: StatusChipProps) {
  return (
    <div
      className={cn(
        "rounded-full border border-border/70 bg-background px-4 py-3 text-center",
        toneClassName,
      )}
    >
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}
