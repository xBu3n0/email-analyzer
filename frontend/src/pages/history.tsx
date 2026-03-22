import { useCallback, useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ClipboardList, ScanSearch } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import {
  deleteEmailRequestHistoryItem,
  EmailRequestHistoryItem,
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

function resolveHeadline(item: EmailRequestHistoryItem, emptyLabel: string) {
  const candidates = [
    item.filename,
    item.summary,
    item.email_content.trim().split("\n")[0],
  ];

  return candidates.find((value) => value && value.trim()) ?? emptyLabel;
}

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

  const resolveClassificationLabel = (value: boolean | null) => {
    if (value === null) {
      return messages.analyzer.unknown;
    }

    return value
      ? messages.analyzer.productive
      : messages.analyzer.notProductive;
  };

  const resolveClassificationTone = (value: boolean | null) => {
    if (value === null) {
      return "border-border/70 bg-background";
    }

    return value
      ? "border-primary/25 bg-primary/12"
      : "border-border/70 bg-background/80";
  };

  const resolveStatusLabel = (status: string) =>
    (
      ({
        pending: messages.history.pendingStatus,
        processing: messages.history.processingStatus,
        completed: messages.history.completedStatus,
      }) as const
    )[status as "pending" | "processing" | "completed"] ?? status;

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

      {isLoading ? (
        <div className="rounded-[1.5rem] border border-border/70 bg-background/70 p-6 text-center text-sm text-muted-foreground">
          {messages.history.loading}
        </div>
      ) : null}

      {visiblePage && hasItems ? (
        <>
          <PaginationBar
            hasNextPage={hasNextPage}
            hasPreviousPage={hasPreviousPage}
            nextLabel={messages.history.next}
            onNext={() => goToPage(currentPage + 1)}
            onPrevious={() => goToPage(currentPage - 1)}
            pageLabel={
              <>
                {messages.history.page} {visiblePage.page} /{" "}
                {Math.max(visiblePage.total_pages, 1)}
              </>
            }
            previousLabel={messages.history.previous}
          />

          <div className="space-y-4">
            <AnimatePresence initial={false} mode="popLayout">
              {visiblePage.items.map((item) => (
                <HistoryRequestCard
                  key={item.request_id}
                  isDeleting={deletingRequestId === item.request_id}
                  item={item}
                  onDelete={(requestId) => void handleDelete(requestId)}
                  resolveClassificationLabel={resolveClassificationLabel}
                  resolveClassificationTone={resolveClassificationTone}
                  resolveHeadline={resolveHeadline}
                  resolveStatusLabel={resolveStatusLabel}
                />
              ))}
            </AnimatePresence>
          </div>

          <PaginationBar
            hasNextPage={hasNextPage}
            hasPreviousPage={hasPreviousPage}
            nextLabel={messages.history.next}
            onNext={() => goToPage(currentPage + 1)}
            onPrevious={() => goToPage(currentPage - 1)}
            pageLabel={
              <>
                {messages.history.page} {visiblePage.page} /{" "}
                {Math.max(visiblePage.total_pages, 1)}
              </>
            }
            previousLabel={messages.history.previous}
          />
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
