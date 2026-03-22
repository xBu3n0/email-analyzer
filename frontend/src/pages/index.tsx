import { FormEvent, useEffect, useRef, useState } from "react";
import { ClipboardList, ScanSearch } from "lucide-react";

import {
  AnalysisResponse,
  AnalysisStreamEvent,
  AnalysisStreamPhase,
  EmailRequestAccepted,
  queueEmailDocument,
  queueRawEmail,
  waitForAnalysisResult,
} from "@/api";
import { AnalysisResultPanel } from "@/components/analyzer/analysis-result-panel";
import { AnalyzerForm } from "@/components/analyzer/analyzer-form";
import { PageActionLink } from "@/components/page/page-action-link";
import { PageTemplate } from "@/components/templates/page-template";
import { INPUT_MODES, InputMode } from "@/config/app";
import { useI18n } from "@/i18n/use-i18n";

const TEXT_FILE_EXTENSION = ".txt";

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

export default function IndexPage() {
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

  const submitDescriptions: Record<InputMode, string> = {
    text: messages.analyzer.submitTextDescription,
    file: messages.analyzer.submitFileDescription,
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
    <PageTemplate
      action={
        <PageActionLink
          icon={ClipboardList}
          label={messages.analyzer.openHistory}
          to="/history"
        />
      }
      className="rounded-[2.25rem] shadow-[0_20px_60px_-34px_rgba(15,23,42,0.3)]"
      contentClassName="space-y-8"
      description={submitDescriptions[mode]}
      icon={ScanSearch}
      title={messages.analyzer.submitTitle}
    >
      <AnalyzerForm
        error={error}
        isSubmitting={isSubmitting}
        mode={mode}
        normalizedCharacterCount={normalizedCharacterCount}
        onFileChange={setSelectedFile}
        onModeChange={(nextMode) => {
          analysisAbortControllerRef.current?.abort();
          setMode(nextMode);
          setError(null);
          setAcceptedRequest(null);
          setStreamEvent(null);
          setResult(null);
          setDisplayedContent(null);
          setIsContentExpanded(false);
          setAnalysisPhase(null);
          setIsSubmitting(false);
        }}
        onRawTextChange={setRawText}
        onSubmit={handleSubmit}
        rawText={rawText}
        selectedFile={selectedFile}
      />

      <AnalysisResultPanel
        acceptedRequest={acceptedRequest}
        analysisPhase={analysisPhase}
        contentToShow={contentToShow}
        displayedContent={displayedContent}
        isContentExpanded={isContentExpanded}
        onToggleContent={() => setIsContentExpanded((current) => !current)}
        resolveClassificationLabel={resolveClassificationLabel}
        resolveClassificationTone={resolveClassificationTone}
        result={result}
        streamEvent={streamEvent}
      />
    </PageTemplate>
  );
}
