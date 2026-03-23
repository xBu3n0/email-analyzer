import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Copy,
  LoaderCircle,
  Mail,
  Waypoints,
} from "lucide-react";

import {
  AnalysisResponse,
  AnalysisStreamEvent,
  AnalysisStreamPhase,
  EmailRequestAccepted,
} from "@/api";
import { MonospaceContent } from "@/components/page/monospace-content";
import { PanelSurface } from "@/components/page/panel-surface";
import { SectionHeading } from "@/components/page/section-heading";
import { Button } from "@/components/ui/button";
import { useClassificationPresentation } from "@/hooks/use-classification-presentation";
import { useProductiveCategoryPresentation } from "@/hooks/use-productive-category-presentation";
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
  error: string | null;
}

export function AnalysisResultPanel({
  acceptedRequest,
  analysisPhase,
  streamEvent,
  result,
  displayedContent,
  contentToShow,
  error,
}: AnalysisResultPanelProps) {
  const { messages } = useI18n();
  const { resolveClassificationLabel } = useClassificationPresentation();
  const { resolveProductiveCategoryLabel, resolveProductiveCategoryTone } =
    useProductiveCategoryPresentation();
  const [hasCopiedSuggestedResponse, setHasCopiedSuggestedResponse] =
    useState(false);

  useEffect(() => {
    if (!hasCopiedSuggestedResponse) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setHasCopiedSuggestedResponse(false);
    }, 1800);

    return () => window.clearTimeout(timeoutId);
  }, [hasCopiedSuggestedResponse]);

  if (!acceptedRequest && !result) {
    return null;
  }

  async function handleCopySuggestedResponse() {
    if (!result?.suggested_response) {
      return;
    }

    await navigator.clipboard.writeText(result.suggested_response);
    setHasCopiedSuggestedResponse(true);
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
    failed: messages.analyzer.failedStatus,
  };
  const activePhaseMessage =
    analysisPhase && analysisPhase !== "completed"
      ? phaseMessages[analysisPhase]
      : messages.analyzer.analyzing;
  const requestStatusLabel =
    analysisPhase === "completed"
      ? messages.analyzer.completedStatus
      : streamEvent?.type === "error"
        ? messages.analyzer.failedStatus
        : activePhaseMessage;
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
            {requestStatusLabel}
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
        {acceptedRequest && !result && error ? (
          <PanelSurface
            as={motion.div}
            key="analysis-error"
            {...RESULT_PANEL_TRANSITION}
            className="mx-auto max-w-2xl space-y-3 text-center"
          >
            <SectionHeading
              align="center"
              description={messages.analyzer.streamErrorDescription}
              icon={AlertCircle}
              title={messages.analyzer.streamErrorTitle}
            />
            <div className="flex items-center justify-center gap-3 rounded-2xl border border-red-300/70 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/80 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="h-5 w-5" />
              <span className="font-medium">{error}</span>
            </div>
          </PanelSurface>
        ) : null}

        {acceptedRequest && !result && !error ? (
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
            <div className="flex items-center justify-center gap-3 rounded-2xl border border-border/50 bg-background/35 px-4 py-3 text-sm text-foreground">
              <LoaderCircle className="h-5 w-5 animate-spin text-primary" />
              <span className="font-medium">{activePhaseMessage}</span>
            </div>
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
              <div className="mx-auto mt-3 flex max-w-xl flex-wrap items-center justify-center gap-2 text-sm leading-7 text-muted-foreground">
                <span>
                  {messages.analyzer.classification}:{" "}
                  {resolveClassificationLabel(result.productive)}
                </span>
                {result.category ? (
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold",
                      resolveProductiveCategoryTone(result.category),
                    )}
                  >
                    {resolveProductiveCategoryLabel(result.category)}
                  </span>
                ) : null}
              </div>
            </div>

            <dl className="grid gap-x-6 gap-y-3 border-y border-border/50 py-4 text-sm lg:grid-cols-2">
              <div className="space-y-1">
                <dt className="app-label text-left text-xs">
                  {messages.analyzer.internalClassification}
                </dt>
                <dd className="text-foreground">
                  {resolveClassificationLabel(result.internal_prediction)}
                </dd>
              </div>
              <div className="space-y-1">
                <dt className="app-label text-left text-xs">
                  {messages.analyzer.gptClassification}
                </dt>
                <dd className="text-foreground">
                  {resolveClassificationLabel(
                    result.gpt_prediction,
                  )}
                  {result.category ? (
                    <span
                      className={cn(
                        "ml-2 inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                        resolveProductiveCategoryTone(result.category),
                      )}
                    >
                      {resolveProductiveCategoryLabel(result.category)}
                    </span>
                  ) : null}
                </dd>
              </div>
            </dl>

            <section className="space-y-2 rounded-2xl border border-border/50 bg-background/35 px-4 py-3">
              <p className="app-label text-left text-sm">
                {messages.analyzer.summary}
              </p>
              <div className="whitespace-pre-wrap text-base leading-8 text-foreground">
                {result.summary}
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-border/50 bg-background/35 px-4 py-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <SectionHeading
                  align="center"
                  description={messages.analyzer.suggestedResponseDescription}
                  icon={Mail}
                  title={messages.analyzer.suggestedResponse}
                />
                <Button
                  className="rounded-full px-4"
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
              <MonospaceContent className="mx-auto max-w-2xl">
                {result.suggested_response}
              </MonospaceContent>
            </section>

            <details className="group rounded-2xl border border-border/50 bg-background/35 px-4 py-3">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="app-title">
                    {messages.analyzer.receivedContent}
                  </p>
                  {!displayedContent ? (
                    <p className="app-description">
                      {messages.analyzer.noInlineContentDescription}
                    </p>
                  ) : null}
                </div>
                {contentToShow ? (
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition group-open:text-foreground">
                    <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
                  </span>
                ) : null}
              </summary>

              {contentToShow ? (
                <MonospaceContent className="mt-4 max-h-80 overflow-auto text-muted-foreground">
                  {contentToShow}
                </MonospaceContent>
              ) : (
                <p className="mt-4 text-sm leading-7 text-muted-foreground">
                  {messages.analyzer.noInlineContentAvailable}
                </p>
              )}
            </details>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
