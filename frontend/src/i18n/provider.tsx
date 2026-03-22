import { createContext, ReactNode, useContext, useEffect, useState } from "react";

import {
  APP_STORAGE_KEYS,
  DEFAULT_LOCALE,
  INTL_LOCALES,
  LOCALES,
  Locale
} from "@/config/app";
import { Messages, translations } from "@/i18n/translations";

const PORTUGUESE_LANGUAGE_PREFIX = "pt";

interface I18nContextValue {
  locale: Locale;
  messages: Messages;
  setLocale: (locale: Locale) => void;
  formatDate: (value: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getInitialLocale(): Locale {
  if (typeof window === "undefined") {
    return DEFAULT_LOCALE;
  }

  return (
    LOCALES.find((locale) => locale === window.localStorage.getItem(APP_STORAGE_KEYS.locale)) ??
    (navigator.language.toLowerCase().startsWith(PORTUGUESE_LANGUAGE_PREFIX)
      ? "pt-BR"
      : DEFAULT_LOCALE)
  );
}

interface I18nProviderProps {
  children: ReactNode;
}

export function I18nProvider({ children }: I18nProviderProps) {
  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const messages = translations[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = messages.meta.title;
    window.localStorage.setItem(APP_STORAGE_KEYS.locale, locale);
  }, [locale, messages.meta.title]);

  return (
    <I18nContext.Provider
      value={{
        locale,
        messages,
        setLocale,
        formatDate: (value) =>
          new Intl.DateTimeFormat(INTL_LOCALES[locale], {
            dateStyle: "medium",
            timeStyle: "short"
          }).format(new Date(value))
      }}
    >
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);

  if (!context) {
    throw new Error("useI18n must be used within I18nProvider.");
  }

  return context;
}
