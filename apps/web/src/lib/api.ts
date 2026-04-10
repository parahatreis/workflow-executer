import axios from 'axios';

const raw = import.meta.env.VITE_API_URL as string | undefined;

/** Base URL: root `.env` `VITE_API_URL`, or dev proxy `/api`, or production default. */
const baseURL =
  (raw && raw.replace(/\/$/, '')) ||
  (import.meta.env.DEV ? '/api' : 'http://localhost:3001');

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});
