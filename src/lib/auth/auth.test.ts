import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

import { proxy } from "@/proxy";

import { hashPassword, passwordProblem, verifyPassword } from "./password";
import { can, isStaffRole } from "./permissions";
import {
  isLocalhostUrl,
  resolveSafeAuthRedirect,
  sanitizeRedirectPath,
  sanitizeVercelAuthEnv,
} from "./redirect";

describe("password hashing", () => {
  it("verifies the right password and rejects the wrong one", async () => {
    const hash = await hashPassword("correct horse 42");
    expect(hash.startsWith("scrypt$131072$8$1$")).toBe(true);
    expect(await verifyPassword("correct horse 42", hash)).toBe(true);
    expect(await verifyPassword("correct horse 43", hash)).toBe(false);
  }, 20_000);

  it("uses a unique salt per hash", async () => {
    expect(await hashPassword("same password 1")).not.toBe(
      await hashPassword("same password 1"),
    );
  }, 20_000);

  it("rejects malformed stored hashes", async () => {
    expect(await verifyPassword("x", "plaintext")).toBe(false);
    expect(await verifyPassword("x", "bcrypt$1$2$3$4$5")).toBe(false);
  });

  it("enforces the password policy", () => {
    expect(passwordProblem("short1")).toMatch(/12/);
    expect(passwordProblem("onlylettersxx")).toMatch(/number/);
    expect(passwordProblem("a-long-passphrase-9")).toBeNull();
  });
});

describe("role-based access", () => {
  it("grants admins everything", () => {
    expect(can("ADMIN", "settings:manage")).toBe(true);
    expect(can("ADMIN", "alibaba:manage")).toBe(true);
  });
  it("limits editors", () => {
    expect(can("EDITOR", "products:manage")).toBe(true);
    expect(can("EDITOR", "settings:manage")).toBe(false);
    expect(can("EDITOR", "alibaba:manage")).toBe(false);
  });
  it("denies customers and unknown roles", () => {
    expect(isStaffRole("CUSTOMER")).toBe(false);
    expect(can("CUSTOMER", "dashboard:view")).toBe(false);
    expect(can(undefined, "dashboard:view")).toBe(false);
    expect(can("admin", "dashboard:view")).toBe(false);
  });
});

describe("auth redirect safety", () => {
  const PROD_ORIGIN = "https://kishwour.vercel.app";
  const LOCAL_ORIGIN = "http://localhost:3000";

  it("identifies localhost and loopback URLs", () => {
    expect(isLocalhostUrl("http://localhost:3000")).toBe(true);
    expect(isLocalhostUrl("https://localhost/admin")).toBe(true);
    expect(isLocalhostUrl("http://127.0.0.1:3000")).toBe(true);
    expect(isLocalhostUrl("http://0.0.0.0:3000")).toBe(true);
    expect(isLocalhostUrl("http://[::1]:3000")).toBe(true);
    expect(isLocalhostUrl("http://app.localhost:3000")).toBe(true);
    expect(isLocalhostUrl("https://kishwour.vercel.app")).toBe(false);
    expect(isLocalhostUrl("not-a-url")).toBe(false);
  });

  it("strips localhost AUTH_URL / NEXTAUTH_URL on hosted Vercel deployments", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const prodEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      VERCEL: "1",
      VERCEL_ENV: "production",
      AUTH_URL: "http://localhost:3000",
      NEXTAUTH_URL: "http://127.0.0.1:3000",
    };

    sanitizeVercelAuthEnv(prodEnv);
    expect(prodEnv.AUTH_URL).toBeUndefined();
    expect(prodEnv.NEXTAUTH_URL).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it("preserves valid HTTPS AUTH_URL on Vercel Production", () => {
    const prodEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      VERCEL: "1",
      VERCEL_ENV: "production",
      AUTH_URL: PROD_ORIGIN,
    };

    sanitizeVercelAuthEnv(prodEnv);
    expect(prodEnv.AUTH_URL).toBe(PROD_ORIGIN);
  });

  it("preserves localhost AUTH_URL during local development and vercel dev", () => {
    const localEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "development",
      AUTH_URL: LOCAL_ORIGIN,
    };
    sanitizeVercelAuthEnv(localEnv);
    expect(localEnv.AUTH_URL).toBe(LOCAL_ORIGIN);

    const vercelDevEnv: NodeJS.ProcessEnv = {
      NODE_ENV: "development",
      VERCEL: "1",
      VERCEL_ENV: "development",
      AUTH_URL: LOCAL_ORIGIN,
    };
    sanitizeVercelAuthEnv(vercelDevEnv);
    expect(vercelDevEnv.AUTH_URL).toBe(LOCAL_ORIGIN);
  });

  it("sanitizes relative redirect paths and rejects open redirects", () => {
    expect(sanitizeRedirectPath("/admin")).toBe("/admin");
    expect(sanitizeRedirectPath("/admin/products?status=active")).toBe(
      "/admin/products?status=active",
    );
    expect(sanitizeRedirectPath("//evil.com/admin")).toBe("/admin");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/admin");
    expect(sanitizeRedirectPath("https://evil.com/admin")).toBe("/admin");
    expect(sanitizeRedirectPath("http://localhost:3000/admin/login")).toBe("/admin");
    expect(sanitizeRedirectPath("javascript:alert(1)")).toBe("/admin");
    expect(sanitizeRedirectPath("/admin\r\nSet-Cookie: x=1")).toBe("/admin");
    expect(sanitizeRedirectPath(undefined)).toBe("/admin");
  });

  it("resolves safe Auth.js redirects on production and local development", () => {
    expect(resolveSafeAuthRedirect("/admin", PROD_ORIGIN)).toBe(`${PROD_ORIGIN}/admin`);
    expect(resolveSafeAuthRedirect("/admin/login", PROD_ORIGIN)).toBe(
      `${PROD_ORIGIN}/admin/login`,
    );
    expect(resolveSafeAuthRedirect(`${PROD_ORIGIN}/admin/inquiries`, PROD_ORIGIN)).toBe(
      `${PROD_ORIGIN}/admin/inquiries`,
    );

    // Blocks external malicious URLs and localhost leakage in production
    expect(resolveSafeAuthRedirect("https://evil.example/phish", PROD_ORIGIN)).toBe(
      PROD_ORIGIN,
    );
    expect(
      resolveSafeAuthRedirect("http://localhost:3000/admin/login", PROD_ORIGIN),
    ).toBe(PROD_ORIGIN);
    expect(resolveSafeAuthRedirect("//evil.example/admin", PROD_ORIGIN)).toBe(
      PROD_ORIGIN,
    );
    expect(resolveSafeAuthRedirect("javascript:alert(1)", PROD_ORIGIN)).toBe(PROD_ORIGIN);

    // Keeps local development working as expected
    expect(resolveSafeAuthRedirect("/admin", LOCAL_ORIGIN)).toBe(`${LOCAL_ORIGIN}/admin`);
    expect(resolveSafeAuthRedirect("/admin/login", LOCAL_ORIGIN)).toBe(
      `${LOCAL_ORIGIN}/admin/login`,
    );
  });
});

describe("admin proxy guard", () => {
  it("redirects unauthenticated production /admin visits to production /admin/login", () => {
    const req = new NextRequest("https://kishwour.vercel.app/admin");
    const res = proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://kishwour.vercel.app/admin/login");
  });

  it("redirects unauthenticated local /admin visits to local /admin/login", () => {
    const req = new NextRequest("http://localhost:3000/admin/products");
    const res = proxy(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/admin/login");
  });

  it("allows requests carrying an Auth.js session cookie", () => {
    const prodReq = new NextRequest("https://kishwour.vercel.app/admin", {
      headers: { cookie: "__Secure-authjs.session-token=valid-token" },
    });
    expect(proxy(prodReq).headers.get("location")).toBeNull();

    const localReq = new NextRequest("http://localhost:3000/admin", {
      headers: { cookie: "authjs.session-token=valid-token" },
    });
    expect(proxy(localReq).headers.get("location")).toBeNull();
  });
});
