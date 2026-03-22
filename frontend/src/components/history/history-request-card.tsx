import { motion } from "framer-motion";

import { EmailRequestHistoryItem } from "@/api";
import { StatusChip } from "@/components/page/status-chip";
import { Button } from "@/components/ui/button";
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
  resolveHeadline: (
    item: EmailRequestHistoryItem,
    emptyLabel: string,
  ) => string;
  resolveStatusLabel: (status: string) => string;
  resolveClassificationLabel: (value: boolean | null) => string;
  resolveClassificationTone: (value: boolean | null) => string;
  onDelete: (requestId: string) => void;
}

export function HistoryRequestCard({
  item,
  isDeleting,
  resolveHeadline,
  resolveStatusLabel,
  resolveClassificationLabel,
  resolveClassificationTone,
  onDelete,
}: HistoryRequestCardProps) {
  const { formatDate, messages } = useI18n();

  return (
    <motion.article
      layout
      {...HISTORY_ITEM_TRANSITION}
      className={cn(
        "space-y-5 rounded-[1.75rem] border border-border/70 bg-background/70 p-5",
        isDeleting && "pointer-events-none opacity-70",
      )}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold text-foreground">
              {resolveHeadline(item, messages.history.untitledRequest)}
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

      <div className="grid gap-3 lg:grid-cols-3">
        <StatusChip
          label={messages.history.internalClassification}
          toneClassName={resolveClassificationTone(item.internal_prediction)}
          value={resolveClassificationLabel(item.internal_prediction)}
        />
        <StatusChip
          label={messages.history.gptClassification}
          toneClassName={resolveClassificationTone(item.gpt_prediction)}
          value={resolveClassificationLabel(item.gpt_prediction)}
        />
        <StatusChip
          label={messages.history.finalClassification}
          toneClassName={resolveClassificationTone(item.productive)}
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
              {item.suggested_response ?? messages.history.noResponse}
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
  );
}
