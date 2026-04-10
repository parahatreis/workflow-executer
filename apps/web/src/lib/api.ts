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

/** Prefer server `error` payload when `AxiosError` is a failed HTTP response. */
export function formatApiError(err: unknown): string {
  if (isAxiosError(err) && err.response?.data && typeof err.response.data === 'object') {
    const d = err.response.data as { error?: string; code?: string };
    if (typeof d.error === 'string') {
      return typeof d.code === 'string' ? `${d.error} (${d.code})` : d.error;
    }
  }
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}
