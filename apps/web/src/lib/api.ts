import axios, { isAxiosError } from 'axios';

const raw = import.meta.env.VITE_API_URL as string | undefined;

/** Base URL: root `.env` `VITE_API_URL`, or dev proxy `/api`, or production default. */
const baseURL =
  (raw && raw.replace(/\/$/, '')) ||
  (import.meta.env.DEV ? '/api' : 'http://localhost:3001');

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});

export type ApiErrorPayload = {
  message: string;
  code?: string;
  details?: unknown;
};

/** Structured API error from a failed HTTP response (Axios). */
export function getApiErrorPayload(err: unknown): ApiErrorPayload | null {
  if (isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
    const d = err.response.data as { error?: string; code?: string; details?: unknown };
    if (typeof d.error === 'string') {
      return {
        message: typeof d.code === 'string' ? `${d.error} (${d.code})` : d.error,
        code: typeof d.code === 'string' ? d.code : undefined,
        details: d.details,
      };
    }
  }
  return null;
}

/** Prefer server `error` payload when `AxiosError` is a failed HTTP response. */
export function formatApiError(err: unknown): string {
  return getApiErrorPayload(err)?.message ?? (err instanceof Error ? err.message : String(err));
}

/** Map Zod `flatten()` shape from API `details` to first message per field. */
export function zodFieldMessages(details: unknown): Record<string, string> | undefined {
  if (!details || typeof details !== 'object') return undefined;
  const d = details as { fieldErrors?: Record<string, string[] | undefined> };
  if (!d.fieldErrors) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(d.fieldErrors)) {
    const first = v?.[0];
    if (typeof first === 'string') out[k] = first;
  }
  return Object.keys(out).length ? out : undefined;
}
