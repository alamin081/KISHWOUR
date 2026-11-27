import { type NextRequest, NextResponse } from "next/server";

/**
 * Optimistic check only: send visitors without a session cookie to the login page.
 * Real authorization happens on the server in every admin page and server action
 * (src/lib/auth/session.ts).
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies
    .getAll()
    .some(
      (c) =>
        Boolean(c.value) &&
        (c.name === "authjs.session-token" ||
          c.name === "__Secure-authjs.session-token" ||
          c.name.startsWith("authjs.session-token.") ||
          c.name.startsWith("__Secure-authjs.session-token.")),
    );
  if (!hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Everything under /admin except the login page.
  matcher: ["/admin", "/admin/((?!login).*)"],
};
