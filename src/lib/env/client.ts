import { z } from "zod";

/**
 * Public (browser-exposed) environment variables.
 * Only NEXT_PUBLIC_* values may live here. Next.js inlines them at build time,
 * so each one must be referenced explicitly (no dynamic `process.env[key]`).
 *
 * Resolution order for `NEXT_PUBLIC_SITE_URL`:
 *  1. Explicit `NEXT_PUBLIC_SITE_URL` (set in `.env` locally or in Vercel Env Vars).
 *  2. Automatic Vercel branch/deployment URL (`NEXT_PUBLIC_VERCEL_BRANCH_URL` or
 *     `NEXT_PUBLIC_VERCEL_URL`), so Staging/Preview builds never fall back to localhost.
 *  3. `"http://localhost:3000"` for local development when unset.
 */
function isLocalhostUrl(value: string): boolean {
  try {
    const { hostname } = new URL(value.trim());
    const lower = hostname.toLowerCase();
    return (
      lower === "localhost" ||
      lower === "127.0.0.1" ||
      lower === "0.0.0.0" ||
      lower === "::1" ||
      lower === "[::1]" ||
      lower.endsWith(".localhost")
    );
  } catch {
    return false;
  }
}

function resolveSiteUrl(): string | undefined {
  const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV;
  const isHostedVercel =
    vercelEnv === "production" ||
    vercelEnv === "preview" ||
    (Boolean(process.env.VERCEL) && vercelEnv !== "development");

  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit && !(isHostedVercel && isLocalhostUrl(explicit))) {
    return explicit;
  }

  const vercelHost =
    vercelEnv === "production"
      ? process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ||
        process.env.VERCEL_PROJECT_PRODUCTION_URL ||
        process.env.NEXT_PUBLIC_VERCEL_URL ||
        process.env.VERCEL_URL
      : process.env.NEXT_PUBLIC_VERCEL_BRANCH_URL ||
        process.env.NEXT_PUBLIC_VERCEL_URL ||
        process.env.VERCEL_BRANCH_URL ||
        process.env.VERCEL_URL;
  if (vercelHost) {
    return vercelHost.startsWith("http") ? vercelHost : `https://${vercelHost}`;
  }
  return undefined;
}

const clientSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
});

const parsed = clientSchema.safeParse({
  NEXT_PUBLIC_SITE_URL: resolveSiteUrl(),
});

if (!parsed.success) {
  throw new Error(
    `Invalid public environment variables:\n${parsed.error.issues
      .map((i) => `  - ${i.path.join(".")}: ${i.message}`)
      .join("\n")}`,
  );
}

export const clientEnv = parsed.data;
