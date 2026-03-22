import { cn } from "@/lib/utils";

interface StatusChipProps {
  label: string;
  value: string;
  toneClassName?: string;
}

export function StatusChip({ label, value, toneClassName }: StatusChipProps) {
  return (
    <div className={cn("app-pill-panel", toneClassName)}>
      <p className="text-base font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-base font-semibold text-foreground">{value}</p>
    </div>
  );
}
