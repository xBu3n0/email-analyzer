import { useI18n } from "@/i18n/use-i18n";

export function useClassificationPresentation() {
  const { messages } = useI18n();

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

  return {
    resolveClassificationLabel,
    resolveClassificationTone,
  };
}
