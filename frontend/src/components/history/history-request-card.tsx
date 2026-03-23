import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, ChevronDown, Copy } from "lucide-react";

import type { EmailRequestHistoryItem, QueueStatus } from "@/api";
import { MonospaceContent } from "@/components/page/monospace-content";
import { Button } from "@/components/ui/button";
import { useClassificationPresentation } from "@/hooks/use-classification-presentation";
import { useProductiveCategoryPresentation } from "@/hooks/use-productive-category-presentation";
import { useI18n } from "@/i18n/use-i18n";
import { cn } from "@/lib/utils";

const HISTORY_ITEM_TRANSITION = {
  initial: { opacity: 0, y: 12, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -10, scale: 0.97 },
  transition: { duration: 0.18, ease: "easeOut" },
} as const;

interface HistoryRequestCardProps {
  item: EmailRequestHistoryItem;
  isDeleting: boolean;
  onDelete: (requestId: string) => void;
}

export function HistoryRequestCard({
  item,
  isDeleting,
  onDelete,
}: HistoryRequestCardProps) {
  const { formatDate, messages } = useI18n();
  const { resolveClassificationLabel } = useClassificationPresentation();
  const { resolveProductiveCategoryLabel, resolveProductiveCategoryTone } =
    useProductiveCategoryPresentation();
  const [hasCopiedSuggestedResponse, setHasCopiedSuggestedResponse] =
    useState(false);
  const headlineCandidates = [
    item.title,
    item.filename,
    item.email_content.trim().split("\n")[0],
  ];
  const headline =
    headlineCandidates.find((value) => value && value.trim()) ??
    messages.history.untitledRequest;
  const statusLabel =
    (
      {
        pending: messages.history.pendingStatus,
        processing: messages.history.processingStatus,
        completed: messages.history.completedStatus,
        failed: messages.history.failedStatus,
      } as const
    )[item.status as QueueStatus] ?? item.status;
  const statusToneClass =
    (
      {
        pending:
          "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-900/70 dark:bg-sky-950/40 dark:text-sky-300",
        processing:
          "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-300",
        completed:
          "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300",
        failed:
          "border-red-300 bg-red-50 text-red-700 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300",
      } as const
    )[item.status as QueueStatus] ??
    "border-border bg-secondary text-muted-foreground";

  useEffect(() => {
    if (!hasCopiedSuggestedResponse) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setHasCopiedSuggestedResponse(false);
    }, 1800);

    return () => window.clearTimeout(timeoutId);
  }, [hasCopiedSuggestedResponse]);

  async function handleCopySuggestedResponse() {
    if (!item.suggested_response) {
      return;
    }

    await navigator.clipboard.writeText(item.suggested_response);
    setHasCopiedSuggestedResponse(true);
  }

  return (
    <motion.article
      layout
      {...HISTORY_ITEM_TRANSITION}
      className={cn(
        "space-y-5 rounded-3xl border border-border/70 bg-background/70 p-5",
        isDeleting && "pointer-events-none opacity-70",
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold text-foreground">
              {headline}
            </h2>
            <span className={cn("app-status-badge", statusToneClass)}>
              {statusLabel}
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
            <span className="font-mono text-xs">{item.request_id}</span>
          </p>
          <p>
            <span className="font-semibold text-foreground">
              {messages.history.provider}:
            </span>{" "}
            {item.provider ?? "-"}
          </p>
          <Button
            className="rounded-full border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700 dark:border-red-900/80 dark:text-red-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
            disabled={isDeleting}
            onClick={() => onDelete(item.request_id)}
            type="button"
            variant="outline"
          >
            {isDeleting ? messages.history.deleting : messages.history.delete}
          </Button>
        </div>
      </div>

      <dl className="grid gap-x-6 gap-y-3 border-y border-border/50 py-4 text-sm lg:grid-cols-3">
        <div className="space-y-1">
          <dt className="app-label text-left text-xs">
            {messages.history.internalClassification}
          </dt>
          <dd className="text-foreground">
            {resolveClassificationLabel(item.internal_prediction)}
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="app-label text-left text-xs">
            {messages.history.gptClassification}
          </dt>
          <dd className="text-foreground">
            {resolveClassificationLabel(item.gpt_prediction)}
            {item.category ? (
              <span
                className={cn(
                  "ml-2 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                  resolveProductiveCategoryTone(item.category),
                )}
              >
                {resolveProductiveCategoryLabel(item.category)}
              </span>
            ) : null}
          </dd>
        </div>
        <div className="space-y-1">
          <dt className="app-label text-left text-xs">
            {messages.history.finalClassification}
          </dt>
          <dd className="text-foreground">
            {resolveClassificationLabel(item.productive)}
            {item.category ? (
              <span
                className={cn(
                  "ml-2 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                  resolveProductiveCategoryTone(item.category),
                )}
              >
                {resolveProductiveCategoryLabel(item.category)}
              </span>
            ) : null}
          </dd>
        </div>
      </dl>

      {item.summary || item.suggested_response ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="space-y-2 rounded-2xl border border-border/50 bg-background/35 px-4 py-3">
            <p className="app-label text-left text-sm">
              {messages.analyzer.summary}
            </p>
            <div className="whitespace-pre-wrap text-sm leading-7 text-foreground">
              {item.summary ?? messages.history.noResponse}
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-border/50 bg-background/35 px-4 py-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="app-label text-left text-sm">
                {messages.analyzer.suggestedResponse}
              </p>
              <Button
                className="rounded-full px-4"
                disabled={!item.suggested_response}
                onClick={() => void handleCopySuggestedResponse()}
                size="sm"
                type="button"
                variant={hasCopiedSuggestedResponse ? "default" : "outline"}
              >
                {hasCopiedSuggestedResponse ? (
                  <Check className="mr-2 h-4 w-4" />
                ) : (
                  <Copy className="mr-2 h-4 w-4" />
                )}
                {hasCopiedSuggestedResponse
                  ? messages.analyzer.copiedSuggestedResponse
                  : messages.analyzer.copySuggestedResponse}
              </Button>
            </div>
            <MonospaceContent className="text-sm leading-7 text-foreground">
              {item.suggested_response ?? messages.history.noResponse}
            </MonospaceContent>
          </section>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border/70 bg-background/25 px-4 py-3 text-sm text-muted-foreground">
          {messages.history.noResponse}
        </div>
      )}

      <details className="group rounded-2xl border border-border/50 bg-background/35 px-4 py-3">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-foreground">
          <span>{messages.history.originalContent}</span>
          <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition group-open:text-foreground">
            <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
          </span>
        </summary>
        <MonospaceContent className="mt-4 max-h-80 overflow-auto text-muted-foreground">
          {item.email_content}
        </MonospaceContent>
      </details>
    </motion.article>
  );
}
