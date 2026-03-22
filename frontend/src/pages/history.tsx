import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ClipboardList, ScanSearch } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import {
  deleteEmailRequestHistoryItem,
  EmailRequestHistoryItem,
  EmailRequestHistoryPage,
  listEmailRequestHistory,
} from "@/api";
import { AnimatedAlert } from "@/components/animated-alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAsyncData } from "@/hooks/use-async-data";
import { useI18n } from "@/i18n/use-i18n";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 6;
const HISTORY_ITEM_TRANSITION = {
  initial: { opacity: 0, y: 12, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -10, scale: 0.97 },
  transition: { duration: 0.18, ease: "easeOut" },
} as const;

function resolveHeadline(item: EmailRequestHistoryItem, emptyLabel: string) {
  const candidates = [
    item.filename,
    item.summary,
    item.email_content.trim().split("\n")[0],
  ];

  return candidates.find((value) => value && value.trim()) ?? emptyLabel;
}

function HistoryClassificationChip({
  label,
  value,
  toneClassName,
}: {
  label: string;
  value: string;
  toneClassName?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-full border border-border/70 bg-background px-4 py-3 text-center",
        toneClassName,
      )}
    >
      <p className="text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

export default function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { formatDate, messages } = useI18n();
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
    <div className="space-y-6 pb-8">
      <Card className="rounded-[2rem] border-border/70 bg-card/84 shadow-[0_16px_48px_-32px_rgba(15,23,42,0.28)]">
        <CardHeader className="space-y-3">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                <ClipboardList className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <CardTitle>{messages.history.title}</CardTitle>
              </div>
            </div>
            <Link
              className="inline-flex h-11 items-center justify-center rounded-full border border-border/70 bg-background/75 px-5 text-sm font-medium text-muted-foreground transition hover:border-primary/30 hover:bg-primary/5 hover:text-foreground"
              to="/"
            >
              <ScanSearch className="mr-2 h-4 w-4" />
              {messages.history.openAnalyzer}
            </Link>
          </div>
          <CardDescription>{messages.history.description}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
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
              <div className="flex flex-col gap-3 rounded-[1.5rem] border border-border/70 bg-background/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  {messages.history.page} {visiblePage.page} /{" "}
                  {Math.max(visiblePage.total_pages, 1)}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    className="rounded-full"
                    disabled={!hasPreviousPage}
                    onClick={() => goToPage(currentPage - 1)}
                    type="button"
                    variant="outline"
                  >
                    {messages.history.previous}
                  </Button>
                  <Button
                    className="rounded-full"
                    disabled={!hasNextPage}
                    onClick={() => goToPage(currentPage + 1)}
                    type="button"
                    variant="outline"
                  >
                    {messages.history.next}
                  </Button>
                </div>
              </div>

              <div className="space-y-4">
                <AnimatePresence initial={false} mode="popLayout">
                  {visiblePage.items.map((item) => (
                    <motion.article
                      key={item.request_id}
                      layout
                      {...HISTORY_ITEM_TRANSITION}
                      className={cn(
                        "space-y-5 rounded-[1.75rem] border border-border/70 bg-background/70 p-5",
                        deletingRequestId === item.request_id &&
                          "pointer-events-none opacity-70",
                      )}
                    >
                      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-lg font-semibold text-foreground">
                              {resolveHeadline(
                                item,
                                messages.history.untitledRequest,
                              )}
                            </h2>
                            <span className="rounded-full border border-border/70 bg-secondary/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                              {resolveStatusLabel(item.status)}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {formatDate(item.created_at)} ·{" "}
                            {messages.sourceType[item.source_type]}
                          </p>
                        </div>

                        <div className="space-y-2 text-sm text-muted-foreground lg:text-right">
                          <p>
                            <span className="font-semibold text-foreground">
                              {messages.history.requestId}:
                            </span>{" "}
                            <span className="font-mono text-xs">
                              {item.request_id}
                            </span>
                          </p>
                          <p>
                            <span className="font-semibold text-foreground">
                              {messages.history.provider}:
                            </span>{" "}
                            {item.provider ?? "-"}
                          </p>
                          <Button
                            className="rounded-full border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/80 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                            disabled={deletingRequestId === item.request_id}
                            onClick={() => void handleDelete(item.request_id)}
                            type="button"
                            variant="outline"
                          >
                            {deletingRequestId === item.request_id
                              ? messages.history.deleting
                              : messages.history.delete}
                          </Button>
                        </div>
                      </div>

                      <div className="grid gap-3 lg:grid-cols-3">
                        <HistoryClassificationChip
                          label={messages.history.internalClassification}
                          toneClassName={resolveClassificationTone(
                            item.internal_prediction,
                          )}
                          value={resolveClassificationLabel(
                            item.internal_prediction,
                          )}
                        />
                        <HistoryClassificationChip
                          label={messages.history.gptClassification}
                          toneClassName={resolveClassificationTone(
                            item.gpt_prediction,
                          )}
                          value={resolveClassificationLabel(
                            item.gpt_prediction,
                          )}
                        />
                        <HistoryClassificationChip
                          label={messages.history.finalClassification}
                          toneClassName={resolveClassificationTone(
                            item.productive,
                          )}
                          value={resolveClassificationLabel(item.productive)}
                        />
                      </div>

                      {item.summary || item.suggested_response ? (
                        <div className="grid gap-4 lg:grid-cols-2">
                          <section className="space-y-2 rounded-[1.5rem] border border-border/70 bg-card/60 p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                              {messages.analyzer.summary}
                            </p>
                            <p className="text-sm leading-7 text-foreground">
                              {item.summary ?? messages.history.noResponse}
                            </p>
                          </section>

                          <section className="space-y-2 rounded-[1.5rem] border border-border/70 bg-card/60 p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                              {messages.analyzer.suggestedResponse}
                            </p>
                            <pre className="whitespace-pre-wrap font-mono text-sm leading-7 text-foreground">
                              {item.suggested_response ??
                                messages.history.noResponse}
                            </pre>
                          </section>
                        </div>
                      ) : (
                        <div className="rounded-[1.5rem] border border-dashed border-border bg-card/50 p-4 text-sm text-muted-foreground">
                          {messages.history.noResponse}
                        </div>
                      )}

                      <details className="group rounded-[1.5rem] border border-border/70 bg-card/50 p-4">
                        <summary className="cursor-pointer list-none text-sm font-semibold text-foreground">
                          {messages.history.originalContent}
                        </summary>
                        <pre className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap font-mono text-sm leading-7 text-muted-foreground">
                          {item.email_content}
                        </pre>
                      </details>
                    </motion.article>
                  ))}
                </AnimatePresence>
              </div>

              <div className="flex flex-col gap-3 rounded-[1.5rem] border border-border/70 bg-background/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  {messages.history.page} {visiblePage.page} /{" "}
                  {Math.max(visiblePage.total_pages, 1)}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    className="rounded-full"
                    disabled={!hasPreviousPage}
                    onClick={() => goToPage(currentPage - 1)}
                    type="button"
                    variant="outline"
                  >
                    {messages.history.previous}
                  </Button>
                  <Button
                    className="rounded-full"
                    disabled={!hasNextPage}
                    onClick={() => goToPage(currentPage + 1)}
                    type="button"
                    variant="outline"
                  >
                    {messages.history.next}
                  </Button>
                </div>
              </div>
            </>
          ) : null}

          {visiblePage && !hasItems && !isLoading ? (
            <div className="rounded-[1.5rem] border border-dashed border-border bg-background/55 p-8 text-center">
              <p className="text-lg font-semibold text-foreground">
                {messages.history.empty}
              </p>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">
                <Link
                  className="underline decoration-border underline-offset-4"
                  to="/"
                >
                  {messages.nav.analyzer}
                </Link>
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
