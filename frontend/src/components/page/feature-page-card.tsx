import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface FeaturePageCardProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}

export function FeaturePageCard({
  title,
  description,
  icon: Icon,
  action,
  children,
  className,
  contentClassName,
}: FeaturePageCardProps) {
  return (
    <Card
      className={cn(
        "rounded-[2rem] border-border/70 bg-card/84 shadow-[0_16px_48px_-32px_rgba(15,23,42,0.28)]",
        className,
      )}
    >
      <CardHeader className="space-y-3">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            {Icon ? (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                <Icon className="h-5 w-5" />
              </div>
            ) : null}
            <div className="space-y-1">
              <CardTitle className={cn(!Icon && "text-2xl")}>{title}</CardTitle>
            </div>
          </div>
          {action}
        </div>
        {description ? (
          <CardDescription className="max-w-2xl">{description}</CardDescription>
        ) : null}
      </CardHeader>

      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  );
}
