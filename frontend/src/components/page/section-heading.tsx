import { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  align?: "left" | "center";
}

export function SectionHeading({
  title,
  description,
  icon: Icon,
  align = "left",
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "space-y-1",
        align === "center" && "mx-auto max-w-2xl text-center",
      )}
    >
      <div
        className={cn(
          "flex gap-3",
          align === "center" ? "justify-center" : "items-center",
        )}
      >
        {Icon ? <Icon className="h-5 w-5 shrink-0 text-primary" /> : null}
        <p className="text-base font-semibold text-foreground">{title}</p>
      </div>
      {description ? (
        <p className="text-sm text-muted-foreground">{description}</p>
      ) : null}
    </div>
  );
}
