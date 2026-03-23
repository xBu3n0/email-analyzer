import { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";

interface PageActionLinkProps {
  to: string;
  label: string;
  icon: LucideIcon;
}

export function PageActionLink({ to, label, icon: Icon }: PageActionLinkProps) {
  return (
    <Link
      className="inline-flex h-11 items-center justify-center rounded-full border border-primary/30 bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-[0_12px_30px_-18px_hsl(var(--primary))] transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/90 hover:shadow-[0_16px_36px_-18px_hsl(var(--primary))]"
      to={to}
    >
      <Icon className="mr-2 h-4 w-4" />
      {label}
    </Link>
  );
}
