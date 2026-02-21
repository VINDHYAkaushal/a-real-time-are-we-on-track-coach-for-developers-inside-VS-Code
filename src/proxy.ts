import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const RESERVED_PREFIXES = ["/api", "/_next"];
const RESERVED_EXACT = new Set([
  "/favicon.ico",
  "/robots.txt",
  "/sitemap.xml",
  "/jobs",
  "/me",
  "/recruiter",
  "/c",
]);

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/") return NextResponse.next();
  if (RESERVED_EXACT.has(pathname)) return NextResponse.next();
  if (RESERVED_PREFIXES.some((p) => pathname.startsWith(p))) return NextResponse.next();

  // Keep backwards compatibility for the old route.
  if (pathname.startsWith("/u/")) {
    const username = pathname.slice(3).split("/")[0] ?? "";
    if (!username) return NextResponse.next();
    const url = req.nextUrl.clone();
    url.pathname = `/${username}`;
    url.searchParams.delete("u");
    return NextResponse.redirect(url);
  }

  // Only rewrite clean single-segment paths (e.g. "/timothy") to "/?u=timothy".
  const singleSegment =
    pathname.startsWith("/") &&
    pathname.slice(1).length > 0 &&
    !pathname.slice(1).includes("/");
  const hasDot = pathname.includes(".");
  if (!singleSegment || hasDot) return NextResponse.next();

  const username = pathname.slice(1);
  const url = req.nextUrl.clone();
  url.pathname = "/";
  url.searchParams.set("u", username);

  // Rewrite preserves the visible URL ("/timothy") but serves "/?u=timothy".
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/:path*"],
};

