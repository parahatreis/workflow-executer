/**
 * Canonical invoke path on the API server (no `/api` prefix — Vite proxy adds it for the web app).
 * Slug is globally unique; use `encodeURIComponent` for path segments.
 */
export function workflowInvokePath(slug: string): string {
  return `/w/${encodeURIComponent(slug)}/invoke`;
}

export function buildWorkflowInvokeUrl(
  publicBaseUrl: string,
  slug: string,
  pathPrefix = ''
): string {
  const base = publicBaseUrl.replace(/\/$/, '');
  const pre =
    pathPrefix === '' || pathPrefix.startsWith('/')
      ? pathPrefix
      : `/${pathPrefix}`;
  return `${base}${pre}${workflowInvokePath(slug)}`;
}
