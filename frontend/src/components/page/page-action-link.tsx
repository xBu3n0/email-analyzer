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
      className="inline-flex h-11 items-center justify-center rounded-full border border-border/70 bg-background/75 px-5 text-sm font-medium text-muted-foreground transition hover:border-primary/30 hover:bg-primary/5 hover:text-foreground"
      to={to}
    >
      <Icon className="mr-2 h-4 w-4" />
      {label}
    </Link>
  );
}
