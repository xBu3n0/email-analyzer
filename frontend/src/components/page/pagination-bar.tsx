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
    <nav
      aria-label="Pagination"
      className="flex flex-col gap-3 border-y border-border/70 bg-secondary/30 px-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-4"
    >
      <p className="app-description order-2 text-center sm:order-1 sm:text-left">
        {pageLabel}
      </p>
      <div className="order-1 flex items-center justify-center gap-2 sm:order-2 sm:justify-end">
        <Button
          className="h-10 rounded-full border-border/60 bg-transparent px-4 text-muted-foreground hover:border-primary/30 hover:bg-primary/5 hover:text-foreground"
          disabled={!hasPreviousPage}
          onClick={onPrevious}
          type="button"
          variant="outline"
        >
          {previousLabel}
        </Button>
        <Button
          className="h-10 rounded-full border-border/60 bg-transparent px-4 text-muted-foreground hover:border-primary/30 hover:bg-primary/5 hover:text-foreground"
          disabled={!hasNextPage}
          onClick={onNext}
          type="button"
          variant="outline"
        >
          {nextLabel}
        </Button>
      </div>
    </nav>
  );
}
