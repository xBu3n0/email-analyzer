import { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface MonospaceContentProps {
  children: ReactNode;
  className?: string;
}

export function MonospaceContent({
  children,
  className,
}: MonospaceContentProps) {
  return <pre className={cn("app-mono-content", className)}>{children}</pre>;
}
