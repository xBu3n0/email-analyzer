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

  const resolveProductiveCategoryTone = (value: EmailCategory | null) => {
    switch (value) {
      case "meeting":
        return "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-900/70 dark:bg-sky-950/40 dark:text-sky-300";
      case "task":
        return "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/40 dark:text-blue-300";
      case "follow_up":
        return "border-cyan-300 bg-cyan-50 text-cyan-700 dark:border-cyan-900/70 dark:bg-cyan-950/40 dark:text-cyan-300";
      case "project":
        return "border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-900/70 dark:bg-indigo-950/40 dark:text-indigo-300";
      case "request":
        return "border-sky-300 bg-sky-50 text-sky-700 dark:border-sky-900/70 dark:bg-sky-950/40 dark:text-sky-300";
      case "finance":
        return "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300";
      case "hiring":
        return "border-teal-300 bg-teal-50 text-teal-700 dark:border-teal-900/70 dark:bg-teal-950/40 dark:text-teal-300";
      case "support":
        return "border-cyan-300 bg-cyan-50 text-cyan-700 dark:border-cyan-900/70 dark:bg-cyan-950/40 dark:text-cyan-300";
      case "administrative":
        return "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300";
      case "greeting":
        return "border-zinc-300 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-300";
      case "gratitude":
        return "border-stone-300 bg-stone-50 text-stone-700 dark:border-stone-800 dark:bg-stone-950/40 dark:text-stone-300";
      case "celebration":
        return "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-300";
      case "social":
        return "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300";
      case "marketing":
        return "border-orange-300 bg-orange-50 text-orange-700 dark:border-orange-900/70 dark:bg-orange-950/40 dark:text-orange-300";
      case "spam":
        return "border-red-300 bg-red-50 text-red-700 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300";
      default:
        return "border-border/70 bg-background text-foreground";
    }
  };

  return {
    resolveProductiveCategoryLabel,
    resolveProductiveCategoryTone,
  };
}
