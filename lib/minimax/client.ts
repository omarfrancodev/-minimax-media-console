import { getEnv } from "@/lib/env";
import { type MiniMaxError, type MiniMaxErrorCode, buildMiniMaxError } from "@/lib/minimax/errors";

/**
 * Cliente HTTP interno hacia MiniMax.
 *
 * Reglas:
 *   - La API key NUNCA sale del servidor.
 *   - Headers sensibles no se loggean ni se devuelven al cliente.
 *   - Errores se normalizan a `MiniMaxError`.
 */

export interface MiniMaxRequestOptions<TBody = unknown> {
  endpoint: string;
  method?: "GET" | "POST" | "DELETE";
  body?: TBody;
  query?: Record<string, string | number | boolean | undefined>;
  contentType?: "application/json" | "multipart/form-data";
  signal?: AbortSignal;
  /**
   * Si true, la respuesta puede no ser JSON (ej. descarga de audio).
   * Devolverá un Buffer en `raw` y `data` será null.
   */
  expectBinary?: boolean;
}

export interface MiniMaxResponse<TData = unknown> {
  ok: boolean;
  status: number;
  data: TData | null;
  error: MiniMaxError | null;
  raw: unknown;
  traceId?: string;
  taskId?: string;
  fileId?: string;
}

interface ProviderErrorBody {
  base_resp?: {
    status_code?: number;
    status_msg?: string;
  };
  message?: string;
  error?: { message?: string; code?: string | number };
}

function buildUrl(endpoint: string, query?: MiniMaxRequestOptions["query"]): string {
  const env = getEnv();
  const base = env.MINIMAX_API_HOST.replace(/\/+$/, "");
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  let url = `${base}${path}`;
  if (!query || Object.keys(query).length === 0) return url;
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined) continue;
    usp.set(k, String(v));
  }
  const qs = usp.toString();
  if (qs) url += `?${qs}`;
  return url;
}

function safeLog(endpoint: string, status: number, errorCode: MiniMaxErrorCode): void {
  if (process.env.NODE_ENV === "production") return;
  const suffix = errorCode ? ` (code ${errorCode})` : "";
  console.log(`[minimax] ${endpoint} -> ${status}${suffix}`);
}

function buildFormBody(body: unknown): FormData {
  const form = new FormData();
  const obj = body as Record<string, unknown>;
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    if (v instanceof Blob) {
      form.append(k, v);
    } else if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      form.append(k, String(v));
    } else {
      form.append(k, JSON.stringify(v));
    }
  }
  return form;
}

function extractProviderError(parsed: unknown): {
  code: MiniMaxErrorCode;
  message?: string;
} | null {
  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as ProviderErrorBody;
  if (obj.base_resp?.status_code !== undefined) {
    return {
      code: obj.base_resp.status_code,
      message: obj.base_resp.status_msg,
    };
  }
  if (obj.error?.code !== undefined) {
    return { code: obj.error.code, message: obj.error.message };
  }
  if (obj.message) {
    return { code: null, message: obj.message };
  }
  return null;
}

function makeErrorResponse(params: {
  status: number;
  code: MiniMaxErrorCode;
  providerMessage?: string;
  fallbackMessage?: string;
  raw?: unknown;
  traceId?: string;
  taskId?: string;
  fileId?: string;
}): MiniMaxResponse {
  return {
    ok: false,
    status: params.status,
    data: null,
    error: buildMiniMaxError({
      httpStatus: params.status,
      code: params.code,
      providerMessage: params.providerMessage,
      fallbackMessage: params.fallbackMessage,
    }),
    raw: params.raw ?? null,
    traceId: params.traceId,
    taskId: params.taskId,
    fileId: params.fileId,
  };
}

async function performFetch(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: BodyInit | undefined,
  signal: AbortSignal | undefined,
): Promise<Response> {
  return fetch(url, {
    method,
    headers,
    body,
    signal,
    cache: "no-store",
  });
}

function buildHeadersAndBody(options: MiniMaxRequestOptions<unknown>): {
  headers: Record<string, string>;
  body: BodyInit | undefined;
} {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${getEnv().MINIMAX_API_KEY}`,
  };
  if (options.body === undefined) {
    return { headers, body: undefined };
  }
  if (options.contentType === "multipart/form-data") {
    return { headers, body: buildFormBody(options.body) };
  }
  headers["Content-Type"] = "application/json";
  return { headers, body: JSON.stringify(options.body) };
}

async function executeFetch(options: MiniMaxRequestOptions<unknown>): Promise<MiniMaxResponse> {
  const url = buildUrl(options.endpoint, options.query);
  const method = options.method ?? (options.body ? "POST" : "GET");
  const { headers, body } = buildHeadersAndBody(options);

  let res: Response;
  try {
    res = await performFetch(url, method, headers, body, options.signal);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "fetch failed";
    return makeErrorResponse({
      status: 0,
      code: null,
      providerMessage: msg,
      fallbackMessage: "No se pudo conectar con MiniMax. Verifica tu red o el host configurado.",
    });
  }
  return {
    ok: res.ok,
    status: res.status,
    data: null,
    error: null,
    raw: res,
    traceId: res.headers.get("trace-id") ?? undefined,
    taskId: res.headers.get("task-id") ?? undefined,
    fileId: res.headers.get("file-id") ?? undefined,
  };
}

async function handleBinaryDownload(
  res: Response,
  endpoint: string,
  traceId: string | undefined,
  taskId: string | undefined,
  fileId: string | undefined,
): Promise<MiniMaxResponse> {
  const buf = Buffer.from(await res.arrayBuffer());
  safeLog(endpoint, res.status, null);
  if (!res.ok) {
    return makeErrorResponse({
      status: res.status,
      code: null,
      providerMessage: `Descarga fallida (${res.status})`,
      raw: buf,
      traceId,
      taskId,
      fileId,
    });
  }
  return {
    ok: true,
    status: res.status,
    data: null,
    error: null,
    raw: buf,
    traceId,
    taskId,
    fileId,
  };
}

async function parseJsonBody(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function buildErrorFromProvider(ctx: {
  res: Response;
  parsed: unknown;
  traceId: string | undefined;
  taskId: string | undefined;
  fileId: string | undefined;
  endpoint: string;
}): MiniMaxResponse {
  const extracted = extractProviderError(ctx.parsed);
  safeLog(ctx.endpoint, ctx.res.status, extracted?.code ?? null);
  return makeErrorResponse({
    status: ctx.res.status,
    code: extracted?.code ?? null,
    providerMessage: extracted?.message,
    fallbackMessage: `Error HTTP ${ctx.res.status}`,
    raw: ctx.parsed,
    traceId: ctx.traceId,
    taskId: ctx.taskId,
    fileId: ctx.fileId,
  });
}

function buildErrorFromInnerCode(ctx: {
  res: Response;
  parsed: unknown;
  code: number;
  message: string | undefined;
  traceId: string | undefined;
  taskId: string | undefined;
  fileId: string | undefined;
  endpoint: string;
}): MiniMaxResponse {
  safeLog(ctx.endpoint, ctx.res.status, ctx.code);
  return makeErrorResponse({
    status: ctx.res.status,
    code: ctx.code,
    providerMessage: ctx.message,
    raw: ctx.parsed,
    traceId: ctx.traceId,
    taskId: ctx.taskId,
    fileId: ctx.fileId,
  });
}

export async function minimaxRequest<TData = unknown, TBody = unknown>(
  options: MiniMaxRequestOptions<TBody>,
): Promise<MiniMaxResponse<TData>> {
  const exec = await executeFetch(options);
  const res = exec.raw as Response | null;
  if (!res) {
    return exec as MiniMaxResponse<TData>;
  }
  const { traceId, taskId, fileId } = exec;
  if (options.expectBinary) {
    return (await handleBinaryDownload(
      res,
      options.endpoint,
      traceId,
      taskId,
      fileId,
    )) as MiniMaxResponse<TData>;
  }
  const parsed = await parseJsonBody(res);
  if (!res.ok) {
    return buildErrorFromProvider({
      res,
      parsed,
      traceId,
      taskId,
      fileId,
      endpoint: options.endpoint,
    }) as MiniMaxResponse<TData>;
  }
  const inner = extractProviderError(parsed);
  const codeNum = inner && typeof inner.code === "number" ? inner.code : null;
  if (codeNum !== null && codeNum !== 0 && codeNum !== 200) {
    return buildErrorFromInnerCode({
      res,
      parsed,
      code: codeNum,
      message: inner?.message,
      traceId,
      taskId,
      fileId,
      endpoint: options.endpoint,
    }) as MiniMaxResponse<TData>;
  }
  safeLog(options.endpoint, res.status, null);
  return {
    ok: true,
    status: res.status,
    data: parsed as TData,
    error: null,
    raw: parsed,
    traceId,
    taskId,
    fileId,
  };
}
