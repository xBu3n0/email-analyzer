import { LucideIcon } from "lucide-react";

interface PrimaryIconBadgeProps {
  icon: LucideIcon;
  className?: string;
}

export function PrimaryIconBadge({
  icon: Icon,
  className,
}: PrimaryIconBadgeProps) {
  return (
    <div className={className ?? "app-primary-icon-badge"}>
      <Icon className="h-5 w-5" />
    </div>
  );
}
