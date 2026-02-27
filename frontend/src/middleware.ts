import { NextResponse, type NextRequest } from "next/server";

const COOKIE_NAME = "sploink_gate";

function isPublicPath(pathname: string) {
  if (pathname === "/gate") return true;
  if (pathname === "/gate/" || pathname.startsWith("/gate/")) return true;
  // Next internals + common static files.
  if (pathname.startsWith("/_next")) return true;
  if (pathname === "/favicon.ico") return true;
  if (pathname === "/robots.txt" || pathname === "/sitemap.xml") return true;
  // Any file-like path (e.g. /foo.png) should pass through.
  if (pathname.includes(".")) return true;
  return false;
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // Only gate page routes; APIs remain reachable (extension telemetry would break otherwise).
  if (pathname.startsWith("/api")) return NextResponse.next();
  if (isPublicPath(pathname)) return NextResponse.next();

  const cookie = req.cookies.get(COOKIE_NAME)?.value ?? null;
  if (cookie === "1") return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/gate";
  url.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/:path*"],
};

