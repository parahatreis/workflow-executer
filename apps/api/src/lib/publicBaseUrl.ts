import type { FastifyRequest } from 'fastify';
import type { Env } from '../env.js';

/**
 * Base URL for links returned to clients (invoke URL, etc.).
 */
export function resolvePublicBaseUrl(
  request: FastifyRequest,
  env: Pick<Env, 'PUBLIC_API_BASE_URL' | 'API_PORT'>
): string {
  if (env.PUBLIC_API_BASE_URL) {
    return env.PUBLIC_API_BASE_URL.replace(/\/$/, '');
  }
  const xfHost = request.headers['x-forwarded-host'];
  const host =
    typeof xfHost === 'string' && xfHost.length > 0
      ? xfHost
      : request.headers.host;
  const xfProto = request.headers['x-forwarded-proto'];
  const proto =
    typeof xfProto === 'string' && xfProto.length > 0 ? xfProto : 'http';
  if (typeof host === 'string' && host.length > 0) {
    return `${proto}://${host}`;
  }
  return `http://127.0.0.1:${env.API_PORT}`;
}
