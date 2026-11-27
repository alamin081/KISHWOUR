import { afterEach, describe, expect, it, vi } from "vitest";

async function loadClientEnv() {
  vi.resetModules();
  return import("./client");
}

describe("clientEnv NEXT_PUBLIC_SITE_URL resolution", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("preserves localhost in local development", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "");
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("VERCEL", "");
    const { clientEnv } = await loadClientEnv();
    expect(clientEnv.NEXT_PUBLIC_SITE_URL).toBe("http://localhost:3000");
  });

  it("ignores accidental localhost NEXT_PUBLIC_SITE_URL on Vercel Production", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL", "kishwour.vercel.app");
    const { clientEnv } = await loadClientEnv();
    expect(clientEnv.NEXT_PUBLIC_SITE_URL).toBe("https://kishwour.vercel.app");
  });

  it("uses explicit production NEXT_PUBLIC_SITE_URL when valid", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://kishwour.vercel.app");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    const { clientEnv } = await loadClientEnv();
    expect(clientEnv.NEXT_PUBLIC_SITE_URL).toBe("https://kishwour.vercel.app");
  });

  it("falls back to branch URL on Vercel Preview", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_BRANCH_URL", "kishwour-git-staging.vercel.app");
    const { clientEnv } = await loadClientEnv();
    expect(clientEnv.NEXT_PUBLIC_SITE_URL).toBe(
      "https://kishwour-git-staging.vercel.app",
    );
  });
});
