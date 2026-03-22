import { Fragment } from "react";

import { LOCALES, LOCALE_LABELS } from "@/config/app";
import { useI18n } from "@/i18n/use-i18n";
import { cn } from "@/lib/utils";

export function LanguageToggle() {
  const { locale, messages, setLocale } = useI18n();

  return (
    <div
      aria-label={messages.language.changeLanguage}
      className="inline-flex items-center"
      role="group"
      title={messages.language.label}
    >
      <div className="flex items-center border-2 border-border/80 rounded-lg px-2 py-1">
        {LOCALES.map((language, index) => (
          <Fragment key={language}>
            {index > 0 ? (
              <span aria-hidden="true" className="mx-2 h-3.5 w-px bg-border" />
            ) : null}
            <button
              aria-pressed={locale === language}
              className={cn(
                "px-0 py-0 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground transition hover:text-foreground",
                locale === language && "text-primary",
              )}
              onClick={() => setLocale(language)}
              type="button"
            >
              {LOCALE_LABELS[language]}
            </button>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
