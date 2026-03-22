import { StatusChip } from "@/components/page/status-chip";

interface StatusChipGridItem {
  label: string;
  value: string;
  toneClassName?: string;
}

interface StatusChipGridProps {
  items: StatusChipGridItem[];
  className?: string;
}

export function StatusChipGrid({ items, className }: StatusChipGridProps) {
  return (
    <div className={className ?? "grid gap-3 md:grid-cols-2"}>
      {items.map((item) => (
        <StatusChip
          key={item.label}
          label={item.label}
          toneClassName={item.toneClassName}
          value={item.value}
        />
      ))}
    </div>
  );
}
