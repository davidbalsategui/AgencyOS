// Validación del acceso local. Protege frente a DNS rebinding y envíos desde otras webs.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/i;
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export const isLocalHost = (host: string | null): boolean => host !== null && LOCAL_HOST.test(host);

/** Las mutaciones exigen un Origin que coincida exactamente con el Host local. */
export function requestProblem(method: string, host: string | null, origin: string | null): string | null {
  if (!isLocalHost(host)) return "Host no permitido";
  if (SAFE_METHODS.has(method.toUpperCase())) return null;
  return origin !== null && origin.toLowerCase() === `http://${host!.toLowerCase()}` ? null : "Origen no permitido";
}

export function contentSecurityPolicy(nonce: string, dev: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
