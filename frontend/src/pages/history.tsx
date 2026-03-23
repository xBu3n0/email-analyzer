import { useCallback, useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ClipboardList, ScanSearch } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import {
  type EmailRequestHistoryItem,
  deleteEmailRequestHistoryItem,
  EmailRequestHistoryPage,
  listEmailRequestHistory,
} from "@/api";
import { AnimatedAlert } from "@/components/feedback/animated-alert";
import { EmptyStatePanel } from "@/components/feedback/empty-state-panel";
import { HistoryRequestCard } from "@/components/history/history-request-card";
import { PaginationBar } from "@/components/page/pagination-bar";
import { PageActionLink } from "@/components/page/page-action-link";
import { PageTemplate } from "@/components/templates/page-template";
import { Button } from "@/components/ui/button";
import {
  NON_PRODUCTIVE_CATEGORIES,
  PRODUCTIVE_CATEGORIES,
  type EmailCategory,
} from "@/config/app";
import { useAsyncData } from "@/hooks/use-async-data";
import { useProductiveCategoryPresentation } from "@/hooks/use-productive-category-presentation";
import { useI18n } from "@/i18n/use-i18n";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 6;
type HistoryClassificationFilter = "productive" | "not_productive" | "unknown";

function isProductiveCategory(
  category: EmailCategory,
): category is (typeof PRODUCTIVE_CATEGORIES)[number] {
  return (PRODUCTIVE_CATEGORIES as readonly string[]).includes(category);
}

function isNonProductiveCategory(
  category: EmailCategory,
): category is (typeof NON_PRODUCTIVE_CATEGORIES)[number] {
  return (NON_PRODUCTIVE_CATEGORIES as readonly string[]).includes(category);
}

export default function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { messages } = useI18n();
  const { resolveProductiveCategoryLabel } = useProductiveCategoryPresentation();
  const currentPage = Math.max(Number(searchParams.get("page") || "1") || 1, 1);
  const [refreshToken, setRefreshToken] = useState(0);
  const [historyPage, setHistoryPage] =
    useState<EmailRequestHistoryPage | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingRequestId, setDeletingRequestId] = useState<string | null>(
    null,
  );
  const [selectedClassifications, setSelectedClassifications] = useState<
    HistoryClassificationFilter[]
  >([]);
  const [selectedCategories, setSelectedCategories] = useState<EmailCategory[]>(
    [],
  );
  const loadHistoryPage = useCallback(
    (signal: AbortSignal) =>
      listEmailRequestHistory(currentPage, PAGE_SIZE, {
        fallbackMessage: messages.history.loadError,
        signal,
      }),
    [currentPage, messages.history.loadError],
  );
  const { data, error, isLoading } = useAsyncData(
    loadHistoryPage,
    true,
    refreshToken,
  );

  useEffect(() => {
    setHistoryPage(data);
  }, [data]);

  const goToPage = (page: number) => {
    const nextPage = Math.max(page, 1);

    if (nextPage <= 1) {
      setSearchParams({});
      return;
    }

    setSearchParams({ page: String(nextPage) });
  };

  async function handleDelete(requestId: string) {
    if (!historyPage || deletingRequestId) {
      return;
    }

    setActionError(null);
    setDeletingRequestId(requestId);

    try {
      await deleteEmailRequestHistoryItem(requestId, {
        fallbackMessage: messages.history.deleteError,
      });

      const nextItems = historyPage.items.filter(
        (item) => item.request_id !== requestId,
      );
      const nextTotalItems = Math.max(historyPage.total_items - 1, 0);
      const nextTotalPages =
        nextTotalItems === 0
          ? 0
          : Math.ceil(nextTotalItems / historyPage.page_size);

      setHistoryPage({
        ...historyPage,
        items: nextItems,
        total_items: nextTotalItems,
        total_pages: nextTotalPages,
      });

      if (nextItems.length === 0 && currentPage > 1) {
        goToPage(currentPage - 1);
      } else {
        setRefreshToken((current) => current + 1);
      }
    } catch (requestError) {
      setActionError(
        requestError instanceof Error
          ? requestError.message
          : messages.history.deleteError,
      );
    } finally {
      setDeletingRequestId(null);
    }
  }

  const visiblePage = historyPage ?? data;
  const allItems = visiblePage?.items ?? [];
  const hasItems = Boolean(allItems.length);
  const hasPreviousPage = currentPage > 1;
  const hasNextPage = Boolean(
    visiblePage && currentPage < visiblePage.total_pages,
  );
  const classificationCounts: Record<HistoryClassificationFilter, number> = {
    productive: 0,
    not_productive: 0,
    unknown: 0,
  };
  const categoryCounts = new Map<EmailCategory, number>();

  for (const item of allItems) {
    const classification = resolveHistoryClassification(item);
    classificationCounts[classification] += 1;

    if (item.category) {
      categoryCounts.set(item.category, (categoryCounts.get(item.category) ?? 0) + 1);
    }
  }

  const categorySummary = Array.from(categoryCounts.entries()).sort((left, right) => {
    if (right[1] !== left[1]) {
      return right[1] - left[1];
    }

    return left[0].localeCompare(right[0]);
  });
  const productiveCategorySummary = categorySummary.filter(([category]) =>
    isProductiveCategory(category),
  );
  const nonProductiveCategorySummary = categorySummary.filter(([category]) =>
    isNonProductiveCategory(category),
  );
  const filteredItems = allItems.filter((item) => {
    const matchesClassification =
      selectedClassifications.length === 0 ||
      selectedClassifications.includes(resolveHistoryClassification(item));
    const matchesCategory =
      selectedCategories.length === 0 ||
      (item.category !== null && selectedCategories.includes(item.category));

    return matchesClassification && matchesCategory;
  });
  const hasActiveFilters =
    selectedClassifications.length > 0 || selectedCategories.length > 0;
  const paginationLabel = visiblePage ? (
    <>
      {messages.history.page} {visiblePage.page} /{" "}
      {Math.max(visiblePage.total_pages, 1)}
    </>
  ) : null;
  const paginationBar =
    visiblePage && hasItems ? (
      <PaginationBar
        hasNextPage={hasNextPage}
        hasPreviousPage={hasPreviousPage}
        nextLabel={messages.history.next}
        onNext={() => goToPage(currentPage + 1)}
        onPrevious={() => goToPage(currentPage - 1)}
        pageLabel={paginationLabel}
        previousLabel={messages.history.previous}
      />
    ) : null;
  const classificationButtons = [
    {
      key: "productive" as const,
      label: messages.analyzer.productive,
      count: classificationCounts.productive,
    },
    {
      key: "not_productive" as const,
      label: messages.analyzer.notProductive,
      count: classificationCounts.not_productive,
    },
    {
      key: "unknown" as const,
      label: messages.analyzer.unknown,
      count: classificationCounts.unknown,
    },
  ];

  function toggleClassification(filter: HistoryClassificationFilter) {
    setSelectedClassifications((current) =>
      current.includes(filter)
        ? current.filter((item) => item !== filter)
        : [...current, filter],
    );
  }

  function toggleCategory(category: EmailCategory) {
    setSelectedCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category],
    );
  }

  function clearFilters() {
    setSelectedClassifications([]);
    setSelectedCategories([]);
  }

  return (
    <PageTemplate
      action={
        <PageActionLink
          icon={ScanSearch}
          label={messages.history.openAnalyzer}
          to="/"
        />
      }
      contentClassName="space-y-6"
      description={messages.history.description}
      icon={ClipboardList}
      title={messages.history.title}
    >
      <AnimatedAlert
        description={actionError ?? error}
        title={messages.history.errorTitle}
      />

      <div className="rounded-2xl border border-border/50 bg-background/35 px-4 py-3 text-sm text-muted-foreground">
        {messages.history.persistenceNotice}
      </div>

      {visiblePage && hasItems ? (
        <section className="space-y-5 rounded-3xl border border-border/70 bg-background/55 p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-foreground">
                {messages.history.summaryTitle}
              </h2>
              <p className="text-sm text-muted-foreground">
                {messages.history.summaryDescription}
              </p>
            </div>

            <div className="text-sm text-muted-foreground">
              {messages.history.filteredResults}: {filteredItems.length} /{" "}
              {allItems.length}
            </div>
          </div>

          <div className="space-y-3">
            <p className="app-label text-left text-xs">
              {messages.history.classificationFilters}
            </p>
            <div className="flex flex-wrap gap-2">
              {classificationButtons.map((item) => {
                const isActive = selectedClassifications.includes(item.key);

                return (
                  <Button
                    key={item.key}
                    className={cn(
                      "rounded-full px-4",
                      isActive && "shadow-none",
                    )}
                    onClick={() => toggleClassification(item.key)}
                    size="sm"
                    type="button"
                    variant={isActive ? "default" : "outline"}
                  >
                    {item.label}
                    <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs text-current dark:bg-white/10">
                      {item.count}
                    </span>
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="app-label text-left text-xs">
                {messages.history.categoryFilters}
              </p>
              {hasActiveFilters ? (
                <Button
                  className="rounded-full px-3"
                  onClick={clearFilters}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {messages.history.clearFilters}
                </Button>
              ) : null}
            </div>

            {categorySummary.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3">
                  <p className="app-label text-left text-xs">
                    {messages.history.productiveCategories}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {productiveCategorySummary.map(([category, count]) => {
                      const isActive = selectedCategories.includes(category);

                      return (
                        <Button
                          key={category}
                          className={cn(
                            "rounded-full px-4",
                            isActive && "shadow-none",
                          )}
                          onClick={() => toggleCategory(category)}
                          size="sm"
                          type="button"
                          variant={isActive ? "default" : "outline"}
                        >
                          {resolveProductiveCategoryLabel(category)}
                          <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs text-current dark:bg-white/10">
                            {count}
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="app-label text-left text-xs">
                    {messages.history.nonProductiveCategories}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {nonProductiveCategorySummary.map(([category, count]) => {
                      const isActive = selectedCategories.includes(category);

                      return (
                        <Button
                          key={category}
                          className={cn(
                            "rounded-full px-4",
                            isActive && "shadow-none",
                          )}
                          onClick={() => toggleCategory(category)}
                          size="sm"
                          type="button"
                          variant={isActive ? "default" : "outline"}
                        >
                          {resolveProductiveCategoryLabel(category)}
                          <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs text-current dark:bg-white/10">
                            {count}
                          </span>
                        </Button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {messages.history.noCategorySummary}
              </p>
            )}
          </div>
        </section>
      ) : null}

      {isLoading ? (
        <div className="app-panel p-6 text-center text-sm text-muted-foreground">
          {messages.history.loading}
        </div>
      ) : null}

      {visiblePage && hasItems ? (
        <>
          {paginationBar}

          <div className="space-y-4">
            <AnimatePresence initial={false} mode="popLayout">
              {filteredItems.map((item) => (
                <HistoryRequestCard
                  key={item.request_id}
                  isDeleting={deletingRequestId === item.request_id}
                  item={item}
                  onDelete={(requestId) => void handleDelete(requestId)}
                />
              ))}
            </AnimatePresence>
          </div>

          {paginationBar}
        </>
      ) : null}

      {visiblePage && hasItems && filteredItems.length === 0 && !isLoading ? (
        <EmptyStatePanel
          description={messages.history.emptyFilteredDescription}
          title={messages.history.emptyFiltered}
        />
      ) : null}

      {visiblePage && !hasItems && !isLoading ? (
        <EmptyStatePanel
          description={
            <Link
              className="underline decoration-border underline-offset-4"
              to="/"
            >
              {messages.nav.analyzer}
            </Link>
          }
          title={messages.history.empty}
        />
      ) : null}
    </PageTemplate>
  );
}

function resolveHistoryClassification(
  item: EmailRequestHistoryItem,
): HistoryClassificationFilter {
  if (item.productive === true) {
    return "productive";
  }

  if (item.productive === false) {
    return "not_productive";
  }

  return "unknown";
}
