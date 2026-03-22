import { resolveApiBaseUrl } from "@/lib/backend-origin";

const apiBaseUrl = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

interface RequestJsonOptions extends Omit<RequestInit, "body"> {
  body?: BodyInit | null;
  fallbackMessage?: string;
}

export async function requestJson<T>(
  path: string,
  { fallbackMessage = "Request failed.", ...init }: RequestJsonOptions = {},
): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, init);

  if (response.ok) {
    return response.json() as Promise<T>;
  }

  const body = await response.json().catch(() => null);
  throw new Error(body?.detail ?? fallbackMessage);
}

export async function requestVoid(
  path: string,
  { fallbackMessage = "Request failed.", ...init }: RequestJsonOptions = {},
): Promise<void> {
  const response = await fetch(`${apiBaseUrl}${path}`, init);

  if (response.ok) {
    return;
  }

  const body = await response.json().catch(() => null);
  throw new Error(body?.detail ?? fallbackMessage);
}
