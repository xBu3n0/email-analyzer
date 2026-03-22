import { AnimatePresence, motion } from "framer-motion";
import { Mail, Waypoints } from "lucide-react";

import {
  AnalysisResponse,
  AnalysisStreamEvent,
  AnalysisStreamPhase,
  EmailRequestAccepted,
} from "@/api";
import { SectionHeading } from "@/components/page/section-heading";
import { StatusChip } from "@/components/page/status-chip";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/use-i18n";
import { cn } from "@/lib/utils";

const RESULT_PANEL_TRANSITION = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.2, ease: "easeOut" },
} as const;

interface AnalysisResultPanelProps {
  acceptedRequest: EmailRequestAccepted | null;
  analysisPhase: AnalysisStreamPhase | null;
  streamEvent: AnalysisStreamEvent | null;
  result: AnalysisResponse | null;
  displayedContent: string | null;
  contentToShow: string;
  isContentExpanded: boolean;
  onToggleContent: () => void;
  resolveClassificationLabel: (value: boolean | null) => string;
  resolveClassificationTone: (value: boolean | null) => string;
}

export function AnalysisResultPanel({
  acceptedRequest,
  analysisPhase,
  streamEvent,
  result,
  displayedContent,
  contentToShow,
  isContentExpanded,
  onToggleContent,
  resolveClassificationLabel,
  resolveClassificationTone,
}: AnalysisResultPanelProps) {
  const { messages } = useI18n();

  if (!acceptedRequest && !result) {
    return null;
  }

  const resultIndex = Number(result?.productive ?? false);
  const resultToneClasses = [
    "border-border bg-background/70 text-foreground",
    "border-primary/25 bg-primary/12 text-foreground",
  ] as const;
  const badgeLabels = [
    messages.analyzer.notProductiveBadge,
    messages.analyzer.productiveBadge,
  ] as const;
  const classificationLabels = [
    messages.analyzer.notProductive,
    messages.analyzer.productive,
  ] as const;
  const phaseMessages: Record<
    Exclude<AnalysisStreamPhase, "completed">,
    string
  > = {
    connecting: messages.analyzer.connectingToResult,
    queued: messages.analyzer.waitingForResult,
    processing: messages.analyzer.processingResult,
  };
  const activePhaseMessage =
    analysisPhase && analysisPhase !== "completed"
      ? phaseMessages[analysisPhase]
      : messages.analyzer.analyzing;
  const latestStreamMessage =
    streamEvent?.type === "status"
      ? streamEvent.message || streamEvent.status
      : streamEvent?.type === "error"
        ? streamEvent.detail
        : result?.summary || messages.analyzer.waitingSocketEvent;

  return (
    <section className="space-y-5 rounded-[1.9rem] border border-border/70 bg-secondary/20 p-6 sm:p-7">
      <SectionHeading
        align="center"
        description={messages.analyzer.resultDescription}
        title={messages.analyzer.resultTitle}
      />

      {acceptedRequest ? (
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center text-sm text-muted-foreground">
          <p>
            <span className="font-semibold text-foreground">
              {messages.analyzer.requestId}:
            </span>{" "}
            {acceptedRequest.request_id}
          </p>
          <p>
            <span className="font-semibold text-foreground">
              {messages.analyzer.requestStatus}:
            </span>{" "}
            {analysisPhase === "completed"
              ? messages.analyzer.completedStatus
              : activePhaseMessage}
          </p>
          <p>
            <span className="font-semibold text-foreground">
              {messages.analyzer.requestSource}:
            </span>{" "}
            {messages.sourceType[acceptedRequest.source_type]}
          </p>
        </div>
      ) : null}

      <AnimatePresence initial={false} mode="wait">
        {acceptedRequest && !result ? (
          <motion.div
            key="analysis-stream"
            {...RESULT_PANEL_TRANSITION}
            className="mx-auto max-w-2xl space-y-3 rounded-[1.5rem] border border-border/70 bg-background/70 p-5 text-center"
          >
            <SectionHeading
              align="center"
              description={activePhaseMessage}
              icon={Waypoints}
              title={messages.analyzer.websocketTitle}
            />
            <p className="text-sm leading-7 text-foreground">
              {latestStreamMessage}
            </p>
          </motion.div>
        ) : null}

        {result ? (
          <motion.div
            key="analysis-result"
            {...RESULT_PANEL_TRANSITION}
            className="mx-auto max-w-3xl space-y-4"
          >
            <div
              className={cn(
                "mx-auto max-w-xl rounded-full border px-5 py-3 text-center text-sm font-medium",
                resultToneClasses[resultIndex],
              )}
            >
              <span className="mr-2 text-xs uppercase tracking-[0.18em] text-muted-foreground">
                {messages.analyzer.finalDecision}
              </span>
              {badgeLabels[resultIndex]}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <StatusChip
                label={messages.analyzer.internalClassification}
                toneClassName={resolveClassificationTone(
                  result.internal_prediction,
                )}
                value={resolveClassificationLabel(result.internal_prediction)}
              />
              <StatusChip
                label={messages.analyzer.gptClassification}
                toneClassName={resolveClassificationTone(result.gpt_prediction)}
                value={resolveClassificationLabel(result.gpt_prediction)}
              />
            </div>

            <div className="space-y-2 rounded-[1.5rem] border border-border/70 bg-background/70 p-5 text-center">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                {messages.analyzer.classification}
              </p>
              <p className="text-base font-semibold text-foreground">
                {classificationLabels[resultIndex]}
              </p>
            </div>

            <div className="space-y-2 rounded-[1.5rem] border border-border/70 bg-background/70 p-5 text-center">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                {messages.analyzer.summary}
              </p>
              <p className="text-sm leading-7 text-foreground">
                {result.summary}
              </p>
            </div>

            <div className="space-y-3 rounded-[1.5rem] border border-border/70 bg-background/70 p-5">
              <SectionHeading
                align="center"
                description={messages.analyzer.suggestedResponseDescription}
                icon={Mail}
                title={messages.analyzer.suggestedResponse}
              />
              <pre className="mx-auto max-w-2xl whitespace-pre-wrap font-mono text-sm leading-7 text-foreground">
                {result.suggested_response}
              </pre>
            </div>

            <div className="space-y-3 rounded-[1.5rem] border border-border/70 bg-background/70 p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="text-base font-semibold text-foreground">
                    {messages.analyzer.receivedContent}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {displayedContent
                      ? messages.analyzer.receivedContentDescription
                      : messages.analyzer.noInlineContentDescription}
                  </p>
                </div>

                {contentToShow ? (
                  <Button
                    className="rounded-full px-4"
                    onClick={onToggleContent}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {isContentExpanded
                      ? messages.analyzer.showLessContent
                      : messages.analyzer.showAllContent}
                  </Button>
                ) : null}
              </div>

              {contentToShow ? (
                <pre
                  className={cn(
                    "mx-auto max-w-2xl whitespace-pre-wrap font-mono text-sm leading-7 text-foreground",
                    isContentExpanded ? "" : "max-h-48 overflow-hidden",
                  )}
                >
                  {contentToShow}
                </pre>
              ) : (
                <p className="text-sm leading-7 text-muted-foreground">
                  {messages.analyzer.noInlineContentAvailable}
                </p>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
