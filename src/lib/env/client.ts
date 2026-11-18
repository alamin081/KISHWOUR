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
function resolveSiteUrl(): string | undefined {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL;
  }
  const vercelHost =
    process.env.NEXT_PUBLIC_VERCEL_BRANCH_URL ||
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
