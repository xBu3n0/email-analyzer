import { LOCALES, LOCALE_LABELS } from "@/config/app";
import { useI18n } from "@/i18n/use-i18n";
import { cn } from "@/lib/utils";

export function LanguageToggle() {
  const { locale, messages, setLocale } = useI18n();

  return (
    <div
      aria-label={messages.language.changeLanguage}
      className="inline-flex items-center rounded-full border border-border/70 bg-secondary/35 px-1 py-0.5"
      role="group"
      title={messages.language.label}
    >
      <div className="flex items-center [&>*+*]:ml-1.5 [&>*+*]:border-l [&>*+*]:border-border/80 [&>*+*]:pl-1.5">
        {LOCALES.map((language) => (
          <button
            key={language}
            aria-pressed={locale === language}
            className={cn(
              "rounded-sm px-1.5 py-0 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground transition hover:text-foreground",
              locale === language && "bg-primary/12 text-primary",
            )}
            onClick={() => setLocale(language)}
            type="button"
          >
            {LOCALE_LABELS[language]}
          </button>
        ))}
      </div>
    </div>
  );
}
