import type { ProductiveCategory } from "@/api";
import { useI18n } from "@/i18n/use-i18n";
import { useProductiveCategoryPresentation } from "@/hooks/use-productive-category-presentation";

export function useClassificationPresentation() {
  const { messages } = useI18n();
  const { resolveProductiveCategoryLabel } =
    useProductiveCategoryPresentation();

  const resolveClassificationLabel = (
    value: boolean | null,
    productiveCategory: ProductiveCategory | null = null,
  ) => {
    if (value === null) {
      return messages.analyzer.unknown;
    }

    if (!value) {
      return messages.analyzer.notProductive;
    }

    const productiveCategoryLabel =
      resolveProductiveCategoryLabel(productiveCategory);

    if (!productiveCategoryLabel) {
      return messages.analyzer.productive;
    }

    return `${messages.analyzer.productive} · ${productiveCategoryLabel}`;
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
