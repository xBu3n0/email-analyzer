import { useCallback, useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ClipboardList, ScanSearch } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import {
  type EmailRequestHistoryFilters,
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

export default function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { messages } = useI18n();
  const { resolveProductiveCategoryLabel, resolveProductiveCategoryTone } =
    useProductiveCategoryPresentation();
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
      listEmailRequestHistory(
        currentPage,
        PAGE_SIZE,
        {
          classifications: selectedClassifications,
          categories: selectedCategories,
        } satisfies EmailRequestHistoryFilters,
        {
          fallbackMessage: messages.history.loadError,
          signal,
        },
      ),
    [
      currentPage,
      messages.history.loadError,
      selectedCategories,
      selectedClassifications,
    ],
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
    if (!visiblePage || deletingRequestId) {
      return;
    }

    setActionError(null);
    setDeletingRequestId(requestId);

    try {
      await deleteEmailRequestHistoryItem(requestId, {
        fallbackMessage: messages.history.deleteError,
      });

      if (visiblePage.items.length === 1 && currentPage > 1) {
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
  const globalClassificationCounts =
    visiblePage?.summary.classification_counts ?? {
      productive: 0,
      not_productive: 0,
      unknown: 0,
    };
  const globalCategoryCounts = visiblePage?.summary.category_counts ?? {};
  const totalSavedItems =
    globalClassificationCounts.productive +
    globalClassificationCounts.not_productive +
    globalClassificationCounts.unknown;
  const hasAnySavedItems = totalSavedItems > 0;
  const hasPreviousPage = currentPage > 1;
  const hasNextPage = Boolean(
    visiblePage && currentPage < visiblePage.total_pages,
  );
  const productiveCategorySummary = PRODUCTIVE_CATEGORIES.map((category) => [
    category,
    globalCategoryCounts[category] ?? 0,
  ] as const).filter(([, count]) => count > 0);
  const nonProductiveCategorySummary = NON_PRODUCTIVE_CATEGORIES.map((category) => [
    category,
    globalCategoryCounts[category] ?? 0,
  ] as const).filter(([, count]) => count > 0);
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
      count: globalClassificationCounts.productive,
    },
    {
      key: "not_productive" as const,
      label: messages.analyzer.notProductive,
      count: globalClassificationCounts.not_productive,
    },
    {
      key: "unknown" as const,
      label: messages.analyzer.unknown,
      count: globalClassificationCounts.unknown,
    },
  ];

  function toggleClassification(filter: HistoryClassificationFilter) {
    setSelectedClassifications((current) =>
      current.includes(filter)
        ? current.filter((item) => item !== filter)
        : [...current, filter],
    );
    if (currentPage > 1) {
      goToPage(1);
    }
  }

  function toggleCategory(category: EmailCategory) {
    setSelectedCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category],
    );
    if (currentPage > 1) {
      goToPage(1);
    }
  }

  function clearFilters() {
    setSelectedClassifications([]);
    setSelectedCategories([]);
    if (currentPage > 1) {
      goToPage(1);
    }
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

      {visiblePage && hasAnySavedItems ? (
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
              {messages.history.filteredResults}: {visiblePage.total_items}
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

            {productiveCategorySummary.length || nonProductiveCategorySummary.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3">
                  <p className="app-label text-left text-xs">
                    {messages.history.productiveCategories}
                  </p>
                  {productiveCategorySummary.length ? (
                    <div className="flex flex-wrap gap-2">
                      {productiveCategorySummary.map(([category, count]) => {
                        const isActive = selectedCategories.includes(category);

                        return (
                          <Button
                            key={category}
                            className={cn(
                              "rounded-full border px-4 font-semibold",
                              !isActive &&
                                resolveProductiveCategoryTone(category),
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
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {messages.history.noProductiveCategories}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <p className="app-label text-left text-xs">
                    {messages.history.nonProductiveCategories}
                  </p>
                  {nonProductiveCategorySummary.length ? (
                    <div className="flex flex-wrap gap-2">
                      {nonProductiveCategorySummary.map(([category, count]) => {
                        const isActive = selectedCategories.includes(category);

                        return (
                          <Button
                            key={category}
                            className={cn(
                              "rounded-full border px-4 font-semibold",
                              !isActive &&
                                resolveProductiveCategoryTone(category),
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
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {messages.history.noNonProductiveCategories}
                    </p>
                  )}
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
              {allItems.map((item) => (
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

      {visiblePage && !hasItems && hasAnySavedItems && !isLoading ? (
        <EmptyStatePanel
          description={messages.history.emptyFilteredDescription}
          title={messages.history.emptyFiltered}
        />
      ) : null}

      {visiblePage && !hasAnySavedItems && !isLoading ? (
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
