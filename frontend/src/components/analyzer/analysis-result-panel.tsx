import { AnimatePresence, motion } from "framer-motion";
import { Mail, Waypoints } from "lucide-react";

import {
  AnalysisResponse,
  AnalysisStreamEvent,
  AnalysisStreamPhase,
  EmailRequestAccepted,
} from "@/api";
import { LabeledContentCard } from "@/components/page/labeled-content-card";
import { MonospaceContent } from "@/components/page/monospace-content";
import { PanelSurface } from "@/components/page/panel-surface";
import { SectionHeading } from "@/components/page/section-heading";
import { StatusChipGrid } from "@/components/page/status-chip-grid";
import { Button } from "@/components/ui/button";
import { useClassificationPresentation } from "@/hooks/use-classification-presentation";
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
}: AnalysisResultPanelProps) {
  const { messages } = useI18n();
  const { resolveClassificationLabel, resolveClassificationTone } =
    useClassificationPresentation();

  if (!acceptedRequest && !result) {
    return null;
  }

  const resultIndex = Number(result?.productive ?? false);
  const resultToneClasses = [
    "app-result-hero border-border bg-background",
    "app-result-hero border-primary/30 bg-accent",
  ] as const;
  const badgeLabels = [
    messages.analyzer.notProductiveBadge,
    messages.analyzer.productiveBadge,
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
    <section className="space-y-5 rounded-3xl border border-border/70 bg-secondary/20 p-6 sm:p-7">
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
          <PanelSurface
            as={motion.div}
            key="analysis-stream"
            {...RESULT_PANEL_TRANSITION}
            className="mx-auto max-w-2xl space-y-3 text-center"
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
          </PanelSurface>
        ) : null}

        {result ? (
          <motion.div
            key="analysis-result"
            {...RESULT_PANEL_TRANSITION}
            className="mx-auto max-w-3xl space-y-4"
          >
            <div
              className={cn("mx-auto w-auto", resultToneClasses[resultIndex])}
            >
              <p className="app-label mb-3">
                {messages.analyzer.finalDecision}
              </p>
              <p className="text-2xl font-semibold text-foreground sm:text-3xl">
                {badgeLabels[resultIndex]}
              </p>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-muted-foreground">
                {messages.analyzer.classification}:{" "}
                {resolveClassificationLabel(
                  result.productive,
                  result.productive_category,
                )}
              </p>
            </div>

            <StatusChipGrid
              items={[
                {
                  label: messages.analyzer.internalClassification,
                  toneClassName: resolveClassificationTone(
                    result.internal_prediction,
                  ),
                  value: resolveClassificationLabel(result.internal_prediction),
                },
                {
                  label: messages.analyzer.gptClassification,
                  toneClassName: resolveClassificationTone(
                    result.gpt_prediction,
                  ),
                  value: resolveClassificationLabel(
                    result.gpt_prediction,
                    result.productive_category,
                  ),
                },
              ]}
            />

            <LabeledContentCard
              className="app-panel-card"
              label={messages.analyzer.summary}
              value={result.summary}
            />

            <PanelSurface className="app-panel-card space-y-3">
              <SectionHeading
                align="center"
                description={messages.analyzer.suggestedResponseDescription}
                icon={Mail}
                title={messages.analyzer.suggestedResponse}
              />
              <MonospaceContent className="mx-auto max-w-2xl">
                {result.suggested_response}
              </MonospaceContent>
            </PanelSurface>

            <PanelSurface className="app-panel-card space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <p className="app-title">
                    {messages.analyzer.receivedContent}
                  </p>
                  <p className="app-description">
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
                <MonospaceContent
                  className={cn(
                    "mx-auto max-w-2xl",
                    isContentExpanded ? "" : "max-h-48 overflow-hidden",
                  )}
                >
                  {contentToShow}
                </MonospaceContent>
              ) : (
                <p className="text-sm leading-7 text-muted-foreground">
                  {messages.analyzer.noInlineContentAvailable}
                </p>
              )}
            </PanelSurface>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
