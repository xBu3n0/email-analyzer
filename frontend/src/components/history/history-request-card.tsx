import { motion } from "framer-motion";

import { EmailRequestHistoryItem } from "@/api";
import { LabeledContentCard } from "@/components/page/labeled-content-card";
import { MonospaceContent } from "@/components/page/monospace-content";
import { PanelSurface } from "@/components/page/panel-surface";
import { StatusChipGrid } from "@/components/page/status-chip-grid";
import { Button } from "@/components/ui/button";
import { useClassificationPresentation } from "@/hooks/use-classification-presentation";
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
  const { resolveClassificationLabel, resolveClassificationTone } =
    useClassificationPresentation();
  const headlineCandidates = [
    item.filename,
    item.summary,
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
      } as const
    )[item.status as "pending" | "processing" | "completed"] ?? item.status;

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
            <span className="app-status-badge">{statusLabel}</span>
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

      <StatusChipGrid
        className="grid gap-3 lg:grid-cols-3"
        items={[
          {
            label: messages.history.internalClassification,
            toneClassName: resolveClassificationTone(item.internal_prediction),
            value: resolveClassificationLabel(item.internal_prediction),
          },
          {
            label: messages.history.gptClassification,
            toneClassName: resolveClassificationTone(item.gpt_prediction),
            value: resolveClassificationLabel(
              item.gpt_prediction,
              item.productive_category,
            ),
          },
          {
            label: messages.history.finalClassification,
            toneClassName: resolveClassificationTone(item.productive),
            value: resolveClassificationLabel(
              item.productive,
              item.productive_category,
            ),
          },
        ]}
      />

      {item.summary || item.suggested_response ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <LabeledContentCard
            className="app-panel-card text-left"
            label={messages.analyzer.summary}
            labelClassName="text-sm"
            value={item.summary ?? messages.history.noResponse}
            valueClassName="text-sm leading-7"
          />

          <LabeledContentCard
            className="app-panel-card text-left"
            label={messages.analyzer.suggestedResponse}
            labelClassName="text-sm"
            value={
              <MonospaceContent className="text-sm leading-7">
                {item.suggested_response ?? messages.history.noResponse}
              </MonospaceContent>
            }
            valueClassName="leading-normal"
          />
        </div>
      ) : (
        <div className="app-panel-dashed">{messages.history.noResponse}</div>
      )}

      <PanelSurface as="details" className="group app-panel-card bg-card/50">
        <summary className="cursor-pointer list-none text-sm font-semibold text-foreground">
          {messages.history.originalContent}
        </summary>
        <MonospaceContent className="mt-4 max-h-80 overflow-auto text-muted-foreground">
          {item.email_content}
        </MonospaceContent>
      </PanelSurface>
    </motion.article>
  );
}
