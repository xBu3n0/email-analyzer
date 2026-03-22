import { useEffect, useState } from "react";

import {
  APP_STORAGE_KEYS,
  DEFAULT_THEME,
  PREFERRED_DARK_THEME,
  THEME_CLASS_NAME,
  THEME_SETTINGS,
  THEMES,
  Theme,
} from "@/config/app";

const THEME_TRANSITION_CLASS_NAME = "theme-changing";
const THEME_TRANSITION_DURATION_MS = 90;

function resolveTheme(value: string | null): Theme | null {
  return THEMES.find((theme) => theme === value) ?? null;
}

function getPreferredTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? PREFERRED_DARK_THEME
    : DEFAULT_THEME;
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  const settings = THEME_SETTINGS[theme];

  root.classList.add(THEME_TRANSITION_CLASS_NAME);
  root.classList.toggle(THEME_CLASS_NAME, theme === PREFERRED_DARK_THEME);
  root.style.colorScheme = settings.colorScheme;
  root.style.backgroundColor = settings.backgroundColor;
  window.localStorage.setItem(APP_STORAGE_KEYS.theme, theme);

  window.setTimeout(() => {
    root.classList.remove(THEME_TRANSITION_CLASS_NAME);
  }, THEME_TRANSITION_DURATION_MS);
}

function getInitialTheme(): Theme {
  if (typeof window === "undefined") {
    return DEFAULT_THEME;
  }

  return (
    resolveTheme(
      document.documentElement.classList.contains(THEME_CLASS_NAME)
        ? PREFERRED_DARK_THEME
        : window.localStorage.getItem(APP_STORAGE_KEYS.theme),
    ) ?? getPreferredTheme()
  );
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  return {
    theme,
    setTheme,
    toggleTheme: () => setTheme((current) => THEME_SETTINGS[current].nextTheme),
  };
}
