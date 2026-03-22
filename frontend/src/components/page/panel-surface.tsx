import { ElementType, ReactNode } from "react";

import { cn } from "@/lib/utils";

interface PanelSurfaceProps {
  as?: ElementType;
  children: ReactNode;
  className?: string;
}

export function PanelSurface({
  as: Component = "div",
  children,
  className,
}: PanelSurfaceProps) {
  return (
    <Component className={cn("app-panel", className)}>{children}</Component>
  );
}
