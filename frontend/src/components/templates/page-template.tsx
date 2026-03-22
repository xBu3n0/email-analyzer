import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";

import { FeaturePageCard } from "@/components/page/feature-page-card";
import { cn } from "@/lib/utils";

interface PageTemplateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  containerClassName?: string;
}

export function PageTemplate({
  title,
  description,
  icon,
  action,
  children,
  className,
  contentClassName,
  containerClassName,
}: PageTemplateProps) {
  return (
    <div className={cn("space-y-6 pb-8", containerClassName)}>
      <FeaturePageCard
        action={action}
        className={className}
        contentClassName={contentClassName}
        description={description}
        icon={icon}
        title={title}
      >
        {children}
      </FeaturePageCard>
    </div>
  );
}
