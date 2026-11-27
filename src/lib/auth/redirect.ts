/**
 * Safe redirect and URL guards for Auth.js and admin authentication flows.
 *
 * Guarantees:
 * - Production Vercel deployments never fall back or redirect to `localhost` even if
 *   a local `.env` `AUTH_URL` / `NEXTAUTH_URL` was accidentally copied into Vercel.
 * - Redirect targets are restricted to safe relative paths or same-origin URLs
 *   (blocking protocol-relative `//evil.com`, backslash tricks, and external origins).
 */

const LOCALHOST_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
]);

/** Returns true if `value` is a URL pointing at a local loopback host. */
export function isLocalhostUrl(value: string): boolean {
  try {
    const { hostname } = new URL(value.trim());
    const lower = hostname.toLowerCase();
    return LOCALHOST_HOSTNAMES.has(lower) || lower.endsWith(".localhost");
  } catch {
    return false;
  }
}

/** True when running inside a hosted Vercel deployment (Production or Preview, not `vercel dev`). */
export function isHostedVercelEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.VERCEL) && env.VERCEL_ENV !== "development";
}

/**
 * On hosted Vercel deployments, a localhost `AUTH_URL` or `NEXTAUTH_URL` overrides
 * `trustHost: true` inside Auth.js, causing redirects to `http://localhost:3000` and
 * downgrading `__Secure-` HTTPS session cookies. Strip localhost values on Vercel so
 * Auth.js resolves the live HTTPS host from forwarded request headers.
 *
 * Local development (`next dev`, `next start`, `vercel dev`) is left untouched.
 */
export function sanitizeVercelAuthEnv(env: NodeJS.ProcessEnv = process.env): void {
  if (!isHostedVercelEnv(env)) return;

  for (const key of ["AUTH_URL", "NEXTAUTH_URL"] as const) {
    const value = env[key];
    if (value && isLocalhostUrl(value)) {
      console.warn(
        `[auth] Ignoring ${key} pointing to localhost on Vercel deployment; using request host instead.`,
      );
      delete env[key];
    }
  }
}

/**
 * Validates and normalizes an internal relative redirect path.
 * Rejects external origins, protocol-relative URLs (`//...`), backslashes, and control chars.
 */
export function sanitizeRedirectPath(
  target: string | null | undefined,
  fallback = "/admin",
): string {
  if (!target) return fallback;
  const trimmed = target.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /[\u0000-\u001F\u007F\\]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const placeholderOrigin = "https://redirect.invalid";
    const parsed = new URL(trimmed, placeholderOrigin);
    if (parsed.origin !== placeholderOrigin) return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Auth.js `callbacks.redirect` implementation.
 * Only permits safe relative paths or exact same-origin HTTP(S) URLs matching `baseUrl`.
 */
export function resolveSafeAuthRedirect(url: string, baseUrl: string): string {
  let base: URL;
  try {
    base = new URL(baseUrl);
  } catch {
    return "/admin";
  }

  const trimmed = url.trim();
  if (trimmed.startsWith("/")) {
    const safePath = sanitizeRedirectPath(trimmed, "");
    if (!safePath) return base.origin;
    return `${base.origin}${safePath}`;
  }

  try {
    const target = new URL(trimmed);
    const isHttp = target.protocol === "http:" || target.protocol === "https:";
    if (isHttp && target.origin === base.origin) {
      return target.toString();
    }
  } catch {
    // Malformed URL — fall through to base origin.
  }

  return base.origin;
}
