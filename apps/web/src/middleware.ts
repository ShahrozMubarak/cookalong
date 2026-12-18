import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/feed",
  "/saved",
  "/cookbooks",
  "/history",
  "/downloads",
  "/lists",
  "/notifications",
  "/settings",
  "/dawat",
  "/vaults",
  "/vault-invite",
  "/studio",
  "/mod",
  "/admin",
];

function requiresAuth(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function middleware(request: NextRequest) {
  if (
    (process.env.NEXT_PUBLIC_API_MODE ?? "mock") === "mock" &&
    process.env.NODE_ENV !== "test"
  ) {
    return NextResponse.next();
  }

  const { pathname, search } = request.nextUrl;
  if (!requiresAuth(pathname)) {
    return NextResponse.next();
  }

  const hasSession = Boolean(request.cookies.get("rv_session")?.value);
  if (!hasSession) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("returnTo", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|mockServiceWorker.js).*)"],
};
