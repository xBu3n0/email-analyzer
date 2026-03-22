const DEFAULT_API_BASE_URL = "/api";
const DEFAULT_ANALYSIS_WS_URL_TEMPLATE = "/api/ws/{requestId}";
const WEB_HOST_PREFIX = "web.";
const API_HOST_PREFIX = "api.";

function getBrowserLocation() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.location;
}

function swapWebPrefix(host: string) {
  if (!host.startsWith(WEB_HOST_PREFIX)) {
    return null;
  }

  return `${API_HOST_PREFIX}${host.slice(WEB_HOST_PREFIX.length)}`;
}

export function resolveApiBaseUrl(configuredBaseUrl?: string | null) {
  const normalizedConfiguredBaseUrl = configuredBaseUrl?.trim() ?? "";

  if (
    normalizedConfiguredBaseUrl &&
    normalizedConfiguredBaseUrl !== DEFAULT_API_BASE_URL
  ) {
    return normalizedConfiguredBaseUrl.replace(/\/$/, "");
  }

  const location = getBrowserLocation();

  if (location) {
    const apiHost = swapWebPrefix(location.host);

    if (apiHost) {
      return `${location.protocol}//${apiHost}`;
    }
  }

  return DEFAULT_API_BASE_URL;
}

export function resolveAnalysisSocketUrlTemplate(configuredTemplate?: string | null) {
  const normalizedConfiguredTemplate = configuredTemplate?.trim() ?? "";

  if (
    normalizedConfiguredTemplate &&
    normalizedConfiguredTemplate !== DEFAULT_ANALYSIS_WS_URL_TEMPLATE
  ) {
    return normalizedConfiguredTemplate;
  }

  const location = getBrowserLocation();

  if (location) {
    const apiHost = swapWebPrefix(location.host);

    if (apiHost) {
      const protocol = location.protocol === "https:" ? "wss:" : "ws:";
      return `${protocol}//${apiHost}/ws/{requestId}`;
    }
  }

  return DEFAULT_ANALYSIS_WS_URL_TEMPLATE;
}
