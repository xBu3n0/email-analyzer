import { ANALYSIS_SOCKET, API_PATHS, RequestSourceType } from "@/config/app";
import { requestJson, requestVoid } from "@/lib/request";

interface RequestOptions {
  fallbackMessage?: string;
  signal?: AbortSignal;
}

export interface EmailRequestAccepted {
  request_id: string;
  topic: string;
  source_type: RequestSourceType;
  character_count: number;
  status: string;
  filename: string | null;
}

export interface AnalysisResponse {
  request_id: string;
  created_at: string;
  source_type: RequestSourceType;
  filename: string | null;
  character_count: number;
  productive: boolean;
  productive_category: string | null;
  score: number;
  internal_prediction: boolean | null;
  gpt_prediction: boolean | null;
  summary: string;
  suggested_response: string;
  provider: string;
  extracted_text_preview: string;
}

export interface EmailRequestHistoryItem {
  request_id: string;
  created_at: string;
  topic: string;
  status: string;
  source_type: RequestSourceType;
  filename: string | null;
  character_count: number;
  internal_prediction: boolean | null;
  gpt_prediction: boolean | null;
  productive: boolean | null;
  productive_category: string | null;
  provider: string | null;
  email_content: string;
  extracted_text_preview: string;
  summary: string | null;
  suggested_response: string | null;
}

export interface EmailRequestHistoryPage {
  items: EmailRequestHistoryItem[];
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
}

export type AnalysisStreamPhase =
  | "connecting"
  | "queued"
  | "processing"
  | "completed";

export interface AnalysisStreamStatusEvent {
  type: "status";
  request_id: string;
  status: string;
  message?: string | null;
}

export interface AnalysisStreamResultEvent {
  type: "result";
  request_id: string;
  created_at: string;
  source_type: RequestSourceType;
  filename: string | null;
  character_count: number;
  productive: boolean;
  productive_category: string | null;
  score: number;
  internal_prediction: boolean | null;
  gpt_prediction: boolean | null;
  summary: string;
  suggested_response: string;
  provider: string;
  extracted_text_preview: string;
}

export interface AnalysisStreamErrorEvent {
  type: "error";
  request_id?: string;
  detail: string;
}

export type AnalysisStreamEvent =
  | AnalysisStreamStatusEvent
  | AnalysisStreamResultEvent
  | AnalysisStreamErrorEvent;

interface AnalysisStreamCallbacks {
  onEvent?: (event: AnalysisStreamEvent) => void;
  onPhaseChange?: (phase: AnalysisStreamPhase) => void;
  signal?: AbortSignal;
}

const analysisSocketStatusPhases = {
  pending: "queued",
  queued: "queued",
  processing: "processing",
  running: "processing",
  started: "processing",
  completed: "completed",
  done: "completed",
} as const satisfies Record<string, AnalysisStreamPhase>;

function toRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function readString(record: Record<string, unknown>, key: string) {
  return typeof record[key] === "string" ? (record[key] as string) : null;
}

function readNumber(record: Record<string, unknown>, key: string) {
  return typeof record[key] === "number" ? (record[key] as number) : null;
}

function readBoolean(record: Record<string, unknown>, key: string) {
  return typeof record[key] === "boolean" ? (record[key] as boolean) : null;
}

function buildAnalysisSocketUrl(requestId: string) {
  const template =
    import.meta.env.VITE_ANALYSIS_WS_URL_TEMPLATE?.trim() ||
    ANALYSIS_SOCKET.urlTemplate;
  const resolvedPath = template.replace(
    ANALYSIS_SOCKET.requestIdToken,
    encodeURIComponent(requestId),
  );

  if (/^wss?:\/\//.test(resolvedPath)) {
    return resolvedPath;
  }

  const socketOrigin = `${window.location.protocol === "https:" ? "wss:" : "ws:"}//${window.location.host}`;
  return new URL(resolvedPath, socketOrigin).toString();
}

function toAnalysisResponse(
  payload: Record<string, unknown>,
  requestId: string,
): AnalysisResponse | null {
  const candidates = [
    payload,
    toRecord(payload.data),
    toRecord(payload.result),
    toRecord(payload.payload),
  ].filter((value): value is Record<string, unknown> => Boolean(value));

  for (const candidate of candidates) {
    const productive = readBoolean(candidate, "productive");
    const score = readNumber(candidate, "score");
    const summary = readString(candidate, "summary");

    if (productive === null || score === null || !summary) {
      continue;
    }

    return {
      request_id: readString(candidate, "request_id") ?? requestId,
      created_at:
        readString(candidate, "created_at") ?? new Date().toISOString(),
      source_type:
        (readString(candidate, "source_type") as RequestSourceType | null) ??
        "raw",
      filename: readString(candidate, "filename"),
      character_count: readNumber(candidate, "character_count") ?? 0,
      productive,
      productive_category: readString(candidate, "productive_category"),
      score,
      internal_prediction:
        candidate.internal_prediction === null ||
        typeof candidate.internal_prediction === "boolean"
          ? (candidate.internal_prediction as boolean | null)
          : null,
      gpt_prediction:
        candidate.gpt_prediction === null ||
        typeof candidate.gpt_prediction === "boolean"
          ? (candidate.gpt_prediction as boolean | null)
          : null,
      summary,
      suggested_response: readString(candidate, "suggested_response") ?? "",
      provider: readString(candidate, "provider") ?? "stream",
      extracted_text_preview:
        readString(candidate, "extracted_text_preview") ?? "",
    };
  }

  return null;
}

function parseAnalysisStreamEvent(
  payload: unknown,
  requestId: string,
): AnalysisStreamEvent | null {
  const record = toRecord(payload);

  if (!record) {
    return null;
  }

  const result = toAnalysisResponse(record, requestId);

  if (result) {
    return {
      type: "result",
      ...result,
    };
  }

  const errorDetail =
    readString(record, "error") ?? readString(record, "detail");

  if (errorDetail) {
    return {
      type: "error",
      request_id: readString(record, "request_id") ?? requestId,
      detail: errorDetail,
    };
  }

  const status = readString(record, "status");

  if (!status) {
    return null;
  }

  return {
    type: "status",
    request_id: readString(record, "request_id") ?? requestId,
    status,
    message: readString(record, "message"),
  };
}

export async function queueRawEmail(
  email: string,
  persistResult: boolean,
  options?: RequestOptions,
): Promise<EmailRequestAccepted> {
  return requestJson<EmailRequestAccepted>(API_PATHS.emailRequests, {
    method: "POST",
    body: JSON.stringify({ email, persist_result: persistResult }),
    headers: {
      "Content-Type": "application/json",
    },
    ...options,
  });
}

export async function queueEmailDocument(
  file: File,
  persistResult: boolean,
  options?: RequestOptions,
): Promise<EmailRequestAccepted> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("persist_result", String(persistResult));

  return requestJson<EmailRequestAccepted>(API_PATHS.emailRequestUploads, {
    method: "POST",
    body: formData,
    ...options,
  });
}

export async function listEmailRequestHistory(
  page: number,
  pageSize: number,
  options?: RequestOptions,
): Promise<EmailRequestHistoryPage> {
  const searchParams = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });

  return requestJson<EmailRequestHistoryPage>(
    `${API_PATHS.emailRequestHistory}?${searchParams.toString()}`,
    options,
  );
}

export async function deleteEmailRequestHistoryItem(
  requestId: string,
  options?: RequestOptions,
): Promise<void> {
  return requestVoid(`/email-requests/${encodeURIComponent(requestId)}`, {
    method: "DELETE",
    ...options,
  });
}

export function waitForAnalysisResult(
  requestId: string,
  callbacks?: AnalysisStreamCallbacks,
): Promise<AnalysisResponse> {
  callbacks?.onPhaseChange?.("connecting");

  return new Promise((resolve, reject) => {
    const socket = new WebSocket(buildAnalysisSocketUrl(requestId));
    let settled = false;

    const finalize = (action: () => void) => {
      if (settled) {
        return;
      }

      settled = true;
      action();
    };

    const abortListener = () => {
      socket.close();
      finalize(() =>
        reject(
          new DOMException("The analysis stream was cancelled.", "AbortError"),
        ),
      );
    };

    callbacks?.signal?.addEventListener("abort", abortListener, { once: true });

    socket.addEventListener("open", () => {
      callbacks?.onPhaseChange?.("queued");
    });

    socket.addEventListener("message", (event) => {
      let payload: unknown;

      try {
        payload = JSON.parse(event.data) as unknown;
      } catch {
        return;
      }

      const parsedEvent = parseAnalysisStreamEvent(payload, requestId);

      if (!parsedEvent) {
        return;
      }

      callbacks?.onEvent?.(parsedEvent);

      if (parsedEvent.type === "status") {
        const phase =
          analysisSocketStatusPhases[
            parsedEvent.status as keyof typeof analysisSocketStatusPhases
          ] ?? null;

        if (phase) {
          callbacks?.onPhaseChange?.(phase);
        }

        return;
      }

      if (parsedEvent.type === "error") {
        socket.close();
        finalize(() => reject(new Error(parsedEvent.detail)));
        return;
      }

      callbacks?.onPhaseChange?.("completed");
      socket.close();
      finalize(() => resolve(parsedEvent));
    });

    socket.addEventListener("error", () => {
      finalize(() =>
        reject(new Error("Unable to receive the analysis stream.")),
      );
    });

    socket.addEventListener("close", (event) => {
      callbacks?.signal?.removeEventListener("abort", abortListener);

      if (!settled && !event.wasClean) {
        finalize(() =>
          reject(
            new Error(
              "The analysis stream closed before the result was received.",
            ),
          ),
        );
      }
    });
  });
}
