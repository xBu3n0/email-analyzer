import { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface EmptyStatePanelProps {
  title: string;
  description?: ReactNode;
  className?: string;
}

export function EmptyStatePanel({
  title,
  description,
  className,
}: EmptyStatePanelProps) {
  return (
    <div
      className={cn(
        "rounded-[1.5rem] border border-dashed border-border bg-background/55 p-8 text-center",
        className,
      )}
    >
      <p className="text-lg font-semibold text-foreground">{title}</p>
      {description ? (
        <div className="mt-3 text-sm leading-7 text-muted-foreground">
          {description}
        </div>
      ) : null}
    </div>
  );
}
