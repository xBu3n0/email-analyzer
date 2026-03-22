import { FormEvent } from "react";
import { FileText } from "lucide-react";

import { AnimatedAlert } from "@/components/feedback/animated-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { INPUT_MODES, InputMode } from "@/config/app";
import { useI18n } from "@/i18n/use-i18n";

interface AnalyzerFormProps {
  mode: InputMode;
  rawText: string;
  selectedFile: File | null;
  error: string | null;
  isSubmitting: boolean;
  normalizedCharacterCount: number;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onModeChange: (mode: InputMode) => void;
  onRawTextChange: (value: string) => void;
  onFileChange: (file: File | null) => void;
}

export function AnalyzerForm({
  mode,
  rawText,
  selectedFile,
  error,
  isSubmitting,
  normalizedCharacterCount,
  onSubmit,
  onModeChange,
  onRawTextChange,
  onFileChange,
}: AnalyzerFormProps) {
  const { messages } = useI18n();

  const tabLabels: Record<InputMode, string> = {
    text: messages.analyzer.rawTextTab,
    file: messages.analyzer.fileTab,
  };
  const contentHints: Record<InputMode, string> = {
    text: messages.analyzer.contentTextHint,
    file: messages.analyzer.contentFileHint,
  };

  return (
    <form className="space-y-6" onSubmit={onSubmit}>
      <Tabs
        className="space-y-5"
        value={mode}
        onValueChange={(value) => onModeChange(value as InputMode)}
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
            <Label htmlFor="content">{messages.analyzer.contentLabel}</Label>
            <Textarea
              id="content"
              value={rawText}
              onChange={(event) => onRawTextChange(event.target.value)}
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
            onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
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
        {isSubmitting
          ? messages.analyzer.analyzing
          : messages.analyzer.analyzeButton}
      </Button>
    </form>
  );
}
