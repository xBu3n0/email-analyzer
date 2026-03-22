import { useCallback, useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ClipboardList, ScanSearch } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import {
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
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/i18n/use-i18n";

const PAGE_SIZE = 6;

export default function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { messages } = useI18n();
  const currentPage = Math.max(Number(searchParams.get("page") || "1") || 1, 1);
  const [refreshToken, setRefreshToken] = useState(0);
  const [historyPage, setHistoryPage] =
    useState<EmailRequestHistoryPage | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deletingRequestId, setDeletingRequestId] = useState<string | null>(
    null,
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
  const hasItems = Boolean(visiblePage?.items.length);
  const hasPreviousPage = currentPage > 1;
  const hasNextPage = Boolean(
    visiblePage && currentPage < visiblePage.total_pages,
  );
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
              {visiblePage.items.map((item) => (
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
