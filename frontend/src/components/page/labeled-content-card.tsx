import { ReactNode } from "react";

import { PanelSurface } from "@/components/page/panel-surface";
import { cn } from "@/lib/utils";

interface LabeledContentCardProps {
  label: string;
  value: ReactNode;
  className?: string;
  labelClassName?: string;
  valueClassName?: string;
}

export function LabeledContentCard({
  label,
  value,
  className,
  labelClassName,
  valueClassName,
}: LabeledContentCardProps) {
  return (
    <PanelSurface className={cn("space-y-2 text-center", className)}>
      <p className={cn("app-label", labelClassName)}>{label}</p>
      <div
        className={cn("text-base leading-8 text-foreground", valueClassName)}
      >
        {value}
      </div>
    </PanelSurface>
  );
}
