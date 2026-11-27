import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/** Malformed percent-encoding in a research path would hit Next's param decoder (500); answer 400 instead. */
export function proxy(request: NextRequest) {
  const raw = new URL(request.url).pathname;
  try {
    decodeURIComponent(raw);
  } catch {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Invalid symbol. Use an NSE ticker such as TATAPOWER." }, { status: 400 });
    }
    return NextResponse.redirect(new URL("/research?invalid=1", request.url), 307);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/api/research/:path*", "/research/:path*", "/company/:path*"] };
