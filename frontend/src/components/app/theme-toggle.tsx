import { Moon, Sun } from "lucide-react";

import { THEME_SETTINGS, Theme } from "@/config/app";
import { useI18n } from "@/i18n/use-i18n";
import { useTheme } from "@/hooks/use-theme";

const themeIcons: Record<Theme, typeof Moon> = {
  light: Moon,
  dark: Sun,
};

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const { messages } = useI18n();
  const { toggleMessageKey } = THEME_SETTINGS[theme];
  const title = messages.theme[toggleMessageKey];
  const Icon = themeIcons[theme];

  return (
    <button
      aria-label={title}
      className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
      onClick={toggleTheme}
      title={title}
      type="button"
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}
