import type { EmailCategory } from "@/config/app";
import { useI18n } from "@/i18n/use-i18n";

export function useProductiveCategoryPresentation() {
  const { messages } = useI18n();

  const resolveProductiveCategoryLabel = (value: EmailCategory | null) => {
    if (!value) {
      return null;
    }

    return (
      messages.productiveCategory[
        value as keyof typeof messages.productiveCategory
      ] ?? value
    );
  };

  return {
    resolveProductiveCategoryLabel,
  };
}
