import { FormEvent, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ClipboardList,
  FileText,
  Mail,
  ScanSearch,
  SendHorizontal,
  Waypoints,
} from "lucide-react";
import { Link } from "react-router-dom";

import {
  AnalysisResponse,
  AnalysisStreamEvent,
  AnalysisStreamPhase,
  EmailRequestAccepted,
  queueEmailDocument,
  queueRawEmail,
  waitForAnalysisResult,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { INPUT_MODES, InputMode } from "@/config/app";
import { useI18n } from "@/i18n/use-i18n";
import { cn } from "@/lib/utils";

const TEXT_FILE_EXTENSION = ".txt";
const RESULT_PANEL_TRANSITION = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.2, ease: "easeOut" },
} as const;

function ClassificationChip({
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

async function resolveDisplayedContent(
  mode: InputMode,
  rawText: string,
  selectedFile: File | null,
) {
  if (mode === "text") {
    return rawText.trim();
  }

  if (!selectedFile?.name.toLowerCase().endsWith(TEXT_FILE_EXTENSION)) {
    return null;
  }

  return selectedFile.text();
}

export function AnalyzerWorkspace() {
  const { messages } = useI18n();
  const [mode, setMode] = useState<InputMode>(INPUT_MODES[0]);
  const [rawText, setRawText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [acceptedRequest, setAcceptedRequest] =
    useState<EmailRequestAccepted | null>(null);
  const [streamEvent, setStreamEvent] = useState<AnalysisStreamEvent | null>(
    null,
  );
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [displayedContent, setDisplayedContent] = useState<string | null>(null);
  const [isContentExpanded, setIsContentExpanded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analysisPhase, setAnalysisPhase] =
    useState<AnalysisStreamPhase | null>(null);
  const analysisAbortControllerRef = useRef<AbortController | null>(null);

  const tabLabels: Record<InputMode, string> = {
    text: messages.analyzer.rawTextTab,
    file: messages.analyzer.fileTab,
  };
  const submitDescriptions: Record<InputMode, string> = {
    text: messages.analyzer.submitTextDescription,
    file: messages.analyzer.submitFileDescription,
  };
  const contentHints: Record<InputMode, string> = {
    text: messages.analyzer.contentTextHint,
    file: messages.analyzer.contentFileHint,
  };
  const phaseMessages: Record<
    Exclude<AnalysisStreamPhase, "completed">,
    string
  > = {
    connecting: messages.analyzer.connectingToResult,
    queued: messages.analyzer.waitingForResult,
    processing: messages.analyzer.processingResult,
  };

  useEffect(() => {
    return () => {
      analysisAbortControllerRef.current?.abort();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    analysisAbortControllerRef.current?.abort();
    setError(null);
    setAcceptedRequest(null);
    setStreamEvent(null);
    setResult(null);
    setDisplayedContent(null);
    setIsContentExpanded(false);
    setIsSubmitting(true);
    setAnalysisPhase("connecting");

    if (mode === "text" && !rawText.trim()) {
      setError(messages.analyzer.missingTextError);
      setIsSubmitting(false);
      setAnalysisPhase(null);
      return;
    }

    if (mode === "file" && !selectedFile) {
      setError(messages.analyzer.missingFileError);
      setIsSubmitting(false);
      setAnalysisPhase(null);
      return;
    }

    try {
      const abortController = new AbortController();
      analysisAbortControllerRef.current = abortController;
      setDisplayedContent(
        await resolveDisplayedContent(mode, rawText, selectedFile),
      );

      const queuedRequest =
        mode === "text"
          ? await queueRawEmail(rawText, {
              fallbackMessage: messages.analyzer.unexpectedError,
              signal: abortController.signal,
            })
          : await queueEmailDocument(selectedFile!, {
              fallbackMessage: messages.analyzer.unexpectedError,
              signal: abortController.signal,
            });

      setAcceptedRequest(queuedRequest);

      const analysisResult = await waitForAnalysisResult(
        queuedRequest.request_id,
        {
          onEvent: setStreamEvent,
          onPhaseChange: setAnalysisPhase,
          signal: abortController.signal,
        },
      );

      setResult(analysisResult);
      setAnalysisPhase("completed");
    } catch (requestError) {
      if (
        requestError instanceof DOMException &&
        requestError.name === "AbortError"
      ) {
        return;
      }

      setResult(null);
      setError(
        requestError instanceof Error
          ? requestError.message || messages.analyzer.liveStreamError
          : messages.analyzer.unexpectedError,
      );
    } finally {
      analysisAbortControllerRef.current = null;
      setIsSubmitting(false);
    }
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
  const contentToShow =
    displayedContent ?? result?.extracted_text_preview ?? "";
  const normalizedCharacterCount = rawText.trim().length;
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

  return (
    <div className="space-y-6 pb-8">
      <Card className="rounded-[2.25rem] border-border/70 bg-card/84 shadow-[0_20px_60px_-34px_rgba(15,23,42,0.3)]">
        <CardHeader className="space-y-3">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary">
                <ScanSearch className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <CardTitle className="text-2xl">
                  {messages.analyzer.submitTitle}
                </CardTitle>
              </div>
            </div>
            <Link
              className="inline-flex h-11 items-center justify-center rounded-full border border-border/70 bg-background/75 px-5 text-sm font-medium text-muted-foreground transition hover:border-primary/30 hover:bg-primary/5 hover:text-foreground"
              to="/history"
            >
              <ClipboardList className="mr-2 h-4 w-4" />
              {messages.analyzer.openHistory}
            </Link>
          </div>
          <CardDescription className="max-w-2xl">
            {submitDescriptions[mode]}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-8">
          <form className="space-y-6" onSubmit={handleSubmit}>
            <Tabs
              className="space-y-5"
              value={mode}
              onValueChange={(value) => {
                analysisAbortControllerRef.current?.abort();
                setMode(value as InputMode);
                setError(null);
                setAcceptedRequest(null);
                setStreamEvent(null);
                setResult(null);
                setDisplayedContent(null);
                setIsContentExpanded(false);
                setAnalysisPhase(null);
                setIsSubmitting(false);
              }}
            >
              <TabsList>
                {INPUT_MODES.map((inputMode) => (
                  <TabsTrigger key={inputMode} value={inputMode}>
                    {tabLabels[inputMode]}
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value={INPUT_MODES[0]} className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="content">
                    {messages.analyzer.contentLabel}
                  </Label>
                  <Textarea
                    id="content"
                    value={rawText}
                    onChange={(event) => setRawText(event.target.value)}
                    placeholder={messages.analyzer.contentPlaceholder}
                  />
                </div>
                <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                  <p>{contentHints[mode]}</p>
                  <p>
                    {messages.analyzer.characterCount}:{" "}
                    <span className="font-medium text-foreground">
                      {normalizedCharacterCount}
                    </span>
                  </p>
                </div>
              </TabsContent>

              <TabsContent value={INPUT_MODES[1]} className="space-y-2">
                <Label htmlFor="file">{messages.analyzer.fileLabel}</Label>
                <label
                  htmlFor="file"
                  className="flex cursor-pointer flex-col gap-3 rounded-[1.75rem] border border-dashed border-border bg-secondary/35 p-6 transition hover:border-primary/60 hover:bg-accent/50"
                >
                  <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <FileText className="h-4 w-4 text-primary" />
                    {messages.analyzer.chooseDocument}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {selectedFile
                      ? selectedFile.name
                      : messages.analyzer.noFileSelected}
                  </span>
                </label>
                <Input
                  id="file"
                  className="hidden"
                  accept=".pdf,.txt"
                  onChange={(event) =>
                    setSelectedFile(event.target.files?.[0] ?? null)
                  }
                  type="file"
                />
              </TabsContent>
            </Tabs>

            <AnimatedAlert
              description={error}
              title={messages.analyzer.submissionError}
            />

            <Button
              className="h-12 w-full rounded-2xl text-sm font-semibold sm:w-auto sm:px-8"
              disabled={isSubmitting}
              type="submit"
            >
              <SendHorizontal className="h-4 w-4" />
              {isSubmitting
                ? messages.analyzer.analyzing
                : messages.analyzer.analyzeButton}
            </Button>
          </form>

          {acceptedRequest || result ? (
            <section className="space-y-5 rounded-[1.9rem] border border-border/70 bg-secondary/20 p-6 sm:p-7">
              <div className="mx-auto max-w-3xl space-y-2 text-center">
                <h2 className="text-xl font-semibold text-foreground">
                  {messages.analyzer.resultTitle}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {messages.analyzer.resultDescription}
                </p>
              </div>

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
                    <div className="mx-auto max-w-2xl space-y-1 text-center">
                      <div className="flex items-center justify-center gap-3">
                        <Waypoints className="h-5 w-5 shrink-0 text-primary" />
                        <p className="text-base font-semibold text-foreground">
                          {messages.analyzer.websocketTitle}
                        </p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {activePhaseMessage}
                      </p>
                    </div>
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
                      <ClassificationChip
                        label={messages.analyzer.internalClassification}
                        toneClassName={resolveClassificationTone(
                          result.internal_prediction,
                        )}
                        value={resolveClassificationLabel(
                          result.internal_prediction,
                        )}
                      />
                      <ClassificationChip
                        label={messages.analyzer.gptClassification}
                        toneClassName={resolveClassificationTone(
                          result.gpt_prediction,
                        )}
                        value={resolveClassificationLabel(
                          result.gpt_prediction,
                        )}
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
                      <div className="mx-auto max-w-2xl space-y-1 text-center">
                        <div className="flex items-center justify-center gap-3">
                          <Mail className="h-5 w-5 shrink-0 text-primary" />
                          <p className="text-base font-semibold text-foreground">
                            {messages.analyzer.suggestedResponse}
                          </p>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {messages.analyzer.suggestedResponseDescription}
                        </p>
                      </div>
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
                            onClick={() =>
                              setIsContentExpanded((current) => !current)
                            }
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
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
