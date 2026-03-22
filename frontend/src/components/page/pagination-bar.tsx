import { ReactNode } from "react";

import { Button } from "@/components/ui/button";

interface PaginationBarProps {
  pageLabel: ReactNode;
  previousLabel: string;
  nextLabel: string;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

export function PaginationBar({
  pageLabel,
  previousLabel,
  nextLabel,
  hasPreviousPage,
  hasNextPage,
  onPrevious,
  onNext,
}: PaginationBarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-[1.5rem] border border-border/70 bg-background/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">{pageLabel}</p>
      <div className="flex items-center gap-2">
        <Button
          className="rounded-full"
          disabled={!hasPreviousPage}
          onClick={onPrevious}
          type="button"
          variant="outline"
        >
          {previousLabel}
        </Button>
        <Button
          className="rounded-full"
          disabled={!hasNextPage}
          onClick={onNext}
          type="button"
          variant="outline"
        >
          {nextLabel}
        </Button>
      </div>
    </div>
  );
}
