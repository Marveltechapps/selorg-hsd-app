import {apiHost, config} from '../../config/config';
import {storageService} from '../storage/storageService';
import {socketService} from '../socket/socketService';
import {reviewDemoResponse} from '../../demo/reviewDemo';
import type {ApiError} from '../../types';
import {isAccessRevokedCode, notifyUnauthorized} from './sessionExpiry';
import {ASSIGNMENT_EXPIRED_CODE, notifyAssignmentExpired} from './assignmentExpiry';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  retry?: boolean;
  /** When true, body is FormData and Content-Type is left for the runtime to set. */
  form?: boolean;
  /** Skip Authorization header (public auth routes). */
  skipAuth?: boolean;
  /** Do not attempt token refresh on 401 (refresh itself, public OTP). */
  skipRefresh?: boolean;
  /** Return `{ data, pagination }` instead of unwrapping data only. */
  withPagination?: boolean;
  /** The dev-host switch already consumed the one safe retry. */
  hostFailoverUsed?: boolean;
}

/** Reads and writes that carry an idempotency key can be sent again. Other writes may already have been saved. */
function canRetry(opts: RequestOptions): boolean {
  if (opts.retry === false) return false;
  const method = String(opts.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const headers = opts.headers || {};
  const key =
    headers['Idempotency-Key'] || headers['idempotency-key'] || headers['X-Idempotency-Key'];
  return typeof key === 'string' && key.trim().length > 0;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  pages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

function normaliseError(status: number, code: string, message: string): ApiError {
  return {status, code, message};
}

/**
 * True only for a dropped connection. A TypeError from our own code, or an HTTP
 * body we could not parse, must not be shown as "Network unavailable."
 */
function isTransportFailure(err: unknown): boolean {
  const message = String((err as Error | undefined)?.message || '');
  return /network request failed|failed to fetch|network error|internet connection appears to be offline/i.test(
    message,
  );
}

const PUBLIC_NO_REFRESH = [
  '/auth/send-otp',
  '/auth/resend-otp',
  '/auth/verify-otp',
  '/auth/refresh',
  '/auth/logout',
];

type RefreshOutcome = 'ok' | 'rejected' | 'unavailable';
let refreshInFlight: Promise<RefreshOutcome> | null = null;
/** Backend reason when the last refresh was refused because HSD access was revoked. */
let lastRefreshDenial: string | null = null;

async function authHeader(skipAuth?: boolean): Promise<Record<string, string>> {
  if (skipAuth) {
    return {};
  }
  const token = await storageService.getItem<string>(storageService.KEYS.token);
  return token ? {Authorization: `Bearer ${token}`} : {};
}

async function tryRefreshSession(): Promise<RefreshOutcome> {
  if (refreshInFlight) {
    return refreshInFlight;
  }
  refreshInFlight = (async () => {
    try {
      const refreshToken = await storageService.getItem<string>(
        storageService.KEYS.refreshToken,
      );
      if (!refreshToken) {
        return 'rejected';
      }
      const operator = await storageService.getItem<{deviceId?: string}>(
        storageService.KEYS.operator,
      );
      const deviceId =
        operator?.deviceId && operator.deviceId !== 'N/A' ? operator.deviceId : undefined;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), config.REQUEST_TIMEOUT_MS);
      try {
        const res = await fetch(`${apiHost.baseUrl()}/auth/refresh`, {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            refreshToken,
            ...(deviceId ? {deviceId} : {}),
          }),
          signal: controller.signal,
        });
        const text = await res.text();
        const data = text ? JSON.parse(text) : null;
        if (res.status >= 500) {
          return 'unavailable';
        }
        if (!res.ok) {
          const code = data?.error?.appCode ?? data?.code;
          if (isAccessRevokedCode(code)) {
            lastRefreshDenial = data?.message ?? data?.error?.message ?? null;
          }
          return 'rejected';
        }
        const payload =
          data && typeof data === 'object' && data.success === true && 'data' in data
            ? data.data
            : data;
        if (!payload?.token || !payload?.refreshToken) {
          return 'rejected';
        }
        await storageService.setItem(storageService.KEYS.token, payload.token);
        await storageService.setItem(storageService.KEYS.refreshToken, payload.refreshToken);
        socketService.connect(payload.token);
        return 'ok';
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      return 'unavailable';
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

type RawResult<T> = {payload: T; pagination: PaginationMeta | null};

async function raw<T>(path: string, opts: RequestOptions): Promise<RawResult<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    opts.timeoutMs ?? config.REQUEST_TIMEOUT_MS,
  );

  try {
    const auth = await authHeader(opts.skipAuth);
    const demo = reviewDemoResponse(
      opts.method ?? 'GET',
      path,
      opts.body,
      auth.Authorization?.replace('Bearer ', '') ?? null,
    );
    if (demo) {
      return demo as RawResult<T>;
    }
    const res = await fetch(`${apiHost.baseUrl()}${path}`, {
      method: opts.method ?? 'GET',
      headers: {
        ...(opts.form ? {} : {'Content-Type': 'application/json'}),
        ...auth,
        ...opts.headers,
      },
      body: opts.form
        ? (opts.body as FormData)
        : opts.body != null
          ? JSON.stringify(opts.body)
          : undefined,
      signal: controller.signal,
    });

    const text = await res.text();
    let data: any = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        // The server answered. A non-JSON page is not a dropped connection.
        throw normaliseError(
          res.status || 502,
          'bad_response',
          res.ok ? 'Unexpected response from the server.' : `Request failed (${res.status})`,
        );
      }
    }

    if (!res.ok) {
      const code: string = data?.error?.appCode ?? data?.code ?? 'http_error';
      const message: string =
        data?.message ?? data?.error?.message ?? `Request failed (${res.status})`;
      if (isAccessRevokedCode(code)) {
        notifyUnauthorized(path, message);
      } else if (code === ASSIGNMENT_EXPIRED_CODE) {
        notifyAssignmentExpired(message);
      } else if (
        res.status === 401 &&
        !opts.skipRefresh &&
        !PUBLIC_NO_REFRESH.some(p => path.startsWith(p))
      ) {
        lastRefreshDenial = null;
        const refreshed = await tryRefreshSession();
        if (refreshed === 'ok') {
          return raw<T>(path, {...opts, skipRefresh: true, retry: false});
        }
        if (refreshed === 'unavailable') {
          throw normaliseError(0, 'network', 'Network unavailable.');
        }
        notifyUnauthorized(path, lastRefreshDenial ?? undefined);
      } else if (res.status === 401) {
        notifyUnauthorized(path);
      }
      throw normaliseError(res.status, code, message);
    }

    const payload =
      data && typeof data === 'object' && data.success === true && 'data' in data
        ? data.data
        : data;
    const pagination =
      data && typeof data === 'object' && data.pagination != null
        ? (data.pagination as PaginationMeta)
        : null;
    return {payload: payload as T, pagination};
  } catch (err) {
    if ((err as ApiError).status != null) {
      throw err;
    }
    if ((err as Error).name === 'AbortError') {
      throw normaliseError(0, 'timeout', 'The request timed out.');
    }
    const transport = isTransportFailure(err);
    if (transport && canRetry(opts) && !opts.hostFailoverUsed && apiHost.useFallback()) {
      socketService.reconnect();
      return raw<T>(path, {...opts, hostFailoverUsed: true, retry: false});
    }
    if (!transport) {
      const message = String((err as Error)?.message || '').trim();
      throw normaliseError(0, 'client', message || 'Request failed.');
    }
    const networkError = normaliseError(0, 'network', 'Network unavailable.');
    if (opts.hostFailoverUsed) {
      (networkError as ApiError & {failoverAttempted?: boolean}).failoverAttempted = true;
    }
    throw networkError;
  } finally {
    clearTimeout(timeout);
  }
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  try {
    const {payload} = await raw<T>(path, opts);
    return payload;
  } catch (err) {
    const e = err as ApiError & {failoverAttempted?: boolean};
    if (
      canRetry(opts) &&
      !e.failoverAttempted &&
      (e.code === 'network' || e.code === 'timeout')
    ) {
      const {payload} = await raw<T>(path, {...opts, retry: false});
      return payload;
    }
    throw err;
  }
}

async function requestPaginated<T>(
  path: string,
  opts: RequestOptions = {},
): Promise<{items: T; pagination: PaginationMeta | null}> {
  try {
    const {payload, pagination} = await raw<T>(path, opts);
    return {items: payload, pagination};
  } catch (err) {
    const e = err as ApiError & {failoverAttempted?: boolean};
    if (
      canRetry(opts) &&
      !e.failoverAttempted &&
      (e.code === 'network' || e.code === 'timeout')
    ) {
      const {payload, pagination} = await raw<T>(path, {...opts, retry: false});
      return {items: payload, pagination};
    }
    throw err;
  }
}

export const apiClient = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>(path, {...opts, method: 'GET'}),
  getPaginated: <T>(path: string, opts?: RequestOptions) =>
    requestPaginated<T>(path, {...opts, method: 'GET'}),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, {...opts, method: 'POST', body}),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, {...opts, method: 'PUT', body}),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, {...opts, method: 'PATCH', body}),
  postForm: <T>(path: string, body: FormData, opts?: RequestOptions) =>
    request<T>(path, {...opts, method: 'POST', body, form: true}),
};
