export const APP_STORAGE_KEYS = {
  theme: "email-productivity-theme",
  locale: "email-productivity-locale",
} as const;

export const THEMES = ["light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_CLASS_NAME = "dark";
export const DEFAULT_THEME: Theme = THEMES[0];
export const PREFERRED_DARK_THEME: Theme = THEMES[1];

export const THEME_SETTINGS: Record<
  Theme,
  {
    backgroundColor: string;
    colorScheme: Theme;
    nextTheme: Theme;
    toggleMessageKey: "switchToDark" | "switchToLight";
  }
> = {
  light: {
    backgroundColor: "hsl(42 24% 95%)",
    colorScheme: "light",
    nextTheme: "dark",
    toggleMessageKey: "switchToDark",
  },
  dark: {
    backgroundColor: "hsl(214 30% 10%)",
    colorScheme: "dark",
    nextTheme: "light",
    toggleMessageKey: "switchToLight",
  },
};

export const LOCALES = ["en", "pt-BR"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "pt-BR";
export const LOCALE_LABELS: Record<Locale, string> = {
  en: "EN",
  "pt-BR": "PT",
};

export const INTL_LOCALES: Record<Locale, string> = {
  en: "en-US",
  "pt-BR": "pt-BR",
};

export const INPUT_MODES = ["text", "file"] as const;
export type InputMode = (typeof INPUT_MODES)[number];

export const REQUEST_SOURCE_TYPES = ["pdf", "txt", "raw"] as const;
export type RequestSourceType = (typeof REQUEST_SOURCE_TYPES)[number];

export const QUEUE_STATUSES = [
  "pending",
  "processing",
  "completed",
  "failed",
] as const;
export type QueueStatus = (typeof QUEUE_STATUSES)[number];

export const PRODUCTIVE_CATEGORIES = [
  "meeting",
  "task",
  "follow_up",
  "project",
  "request",
  "finance",
  "hiring",
  "support",
  "administrative",
] as const;
export type ProductiveCategory = (typeof PRODUCTIVE_CATEGORIES)[number];

export const NON_PRODUCTIVE_CATEGORIES = [
  "greeting",
  "gratitude",
  "celebration",
  "social",
  "marketing",
  "spam",
] as const;
export type NonProductiveCategory =
  (typeof NON_PRODUCTIVE_CATEGORIES)[number];

export const EMAIL_CATEGORIES = [
  ...PRODUCTIVE_CATEGORIES,
  ...NON_PRODUCTIVE_CATEGORIES,
] as const;
export type EmailCategory =
  | ProductiveCategory
  | NonProductiveCategory;

export const ANALYSIS_PROVIDERS = [
  "internal",
  "gpt",
  "internal+gpt",
] as const;
export type AnalysisProvider = (typeof ANALYSIS_PROVIDERS)[number];

export const API_PATHS = {
  emailRequests: "/email-requests",
  emailRequestUploads: "/email-requests/upload",
  emailRequestHistory: "/email-requests/history",
} as const;

export const ANALYSIS_SOCKET = {
  requestIdToken: "{requestId}",
  urlTemplate: "/api/ws/{requestId}",
} as const;

export const ANALYSIS_STREAM_TIMEOUT_MS = 30_000;

export const PAGE_ROUTE_MARKERS = {
  index: "index",
  root: "/",
  rootIndexAlias: "/index",
} as const;

export const ROUTE_SEGMENT_PATTERNS = {
  dynamic: /^\[(.+)\]$/,
  group: /^\(.+\)$/,
  pageModule: /^.*\/pages\//,
} as const;

export const CONTACT_PROTOCOLS = {
  email: "mailto:",
  whatsapp: "https://wa.me/",
} as const;

export const STATIC_ASSETS = {
  curriculum: "/curriculum.pdf",
} as const;
