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
import { PrimaryIconBadge } from "@/components/page/primary-icon-badge";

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
    <Card className={cn("rounded-3xl border-border/70 bg-card/80", className)}>
      <CardHeader className="space-y-3">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            {Icon ? <PrimaryIconBadge icon={Icon} /> : null}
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
