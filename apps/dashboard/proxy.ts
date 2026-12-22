import { type NextRequest, NextResponse } from "next/server";
import { contentSecurityPolicy, requestProblem } from "./lib/security.ts";

export function proxy(request: NextRequest) {
  const problem = requestProblem(request.method, request.headers.get("host"), request.headers.get("origin"));
  if (problem) {
    return new NextResponse(problem, { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const csp = contentSecurityPolicy(btoa(crypto.randomUUID()), process.env.NODE_ENV === "development");
  const headers = new Headers(request.headers);
  // Next lee el nonce de esta cabecera de la petición para sus propios scripts.
  headers.set("content-security-policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
