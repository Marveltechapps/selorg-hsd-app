import {config} from '../../config/config';
import {storageService} from '../storage/storageService';
import type {ApiError} from '../../types';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  retry?: boolean;
  /** When true, body is FormData and Content-Type is left for the runtime to set. */
  form?: boolean;
}

function normaliseError(status: number, code: string, message: string): ApiError {
  return {status, code, message};
}

async function authHeader(): Promise<Record<string, string>> {
  const token = await storageService.getItem<string>(storageService.KEYS.token);
  return token ? {Authorization: `Bearer ${token}`} : {};
}

async function raw<T>(path: string, opts: RequestOptions): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    opts.timeoutMs ?? config.REQUEST_TIMEOUT_MS,
  );

  try {
    const res = await fetch(`${config.API_BASE_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers: {
        ...(opts.form ? {} : {'Content-Type': 'application/json'}),
        ...(await authHeader()),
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
    const data = text ? JSON.parse(text) : null;

    if (!res.ok) {
      throw normaliseError(
        res.status,
        data?.error?.appCode ?? data?.code ?? 'http_error',
        data?.message ?? data?.error?.message ?? `Request failed (${res.status})`,
      );
    }

    // Unwrap standard { success: true, data: ... } envelope
    const payload =
      data && typeof data === 'object' && data.success === true && 'data' in data
        ? data.data
        : data;
    return payload as T;
  } catch (err) {
    if ((err as ApiError).status != null) {
      throw err;
    }
    if ((err as Error).name === 'AbortError') {
      throw normaliseError(0, 'timeout', 'The request timed out.');
    }
    throw normaliseError(0, 'network', 'Network unavailable.');
  } finally {
    clearTimeout(timeout);
  }
}

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  try {
    return await raw<T>(path, opts);
  } catch (err) {
    const e = err as ApiError;
    if (opts.retry !== false && (e.code === 'network' || e.code === 'timeout')) {
      return raw<T>(path, opts);
    }
    throw err;
  }
}

export const apiClient = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>(path, {...opts, method: 'GET'}),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, {...opts, method: 'POST', body}),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, {...opts, method: 'PUT', body}),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>(path, {...opts, method: 'PATCH', body}),
  postForm: <T>(path: string, body: FormData, opts?: RequestOptions) =>
    request<T>(path, {...opts, method: 'POST', body, form: true}),
};
