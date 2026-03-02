import { NextRequest, NextResponse } from "next/server";

const PROTECTED_ROUTES = ["/radio", "/explore", "/profile", "/stats", "/social"];

/**
 * Lightweight session check for Edge Runtime.
 * Only verifies cookie structure (base64.hmac format).
 * Full HMAC verification happens in API routes (Node.js runtime).
 */
function hasValidSessionFormat(cookieValue: string): boolean {
  try {
    // Decode URI component in case the cookie is URL-encoded (e.g., %3D instead of =)
    const decodedValue = decodeURIComponent(cookieValue);
    const parts = decodedValue.split(".");
    if (parts.length !== 2) return false;

    const [sessionBase64, hmac] = parts;
    if (!sessionBase64 || !hmac) return false;

    // Fast check: is it base64-like and long enough?
    // We skip atob() because Edge Runtime atob() can throw "Invalid character"
    // on strings with URL-safe base64 (- and _), or when the JSON payload 
    // contains UTF-8 characters (like emojis) that break JSON.parse(atob(...)).
    // The actual secure HMAC and expiration check happens in the API routes.
    return sessionBase64.length > 20 && hmac.length >= 40;
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Check if route is protected
  const isProtected = PROTECTED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(route + "/")
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const sessionCookie = request.cookies.get("spotify_session")?.value;

  if (!sessionCookie || !hasValidSessionFormat(sessionCookie)) {
    const loginUrl = new URL("/", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Add security headers for protected routes
  const response = NextResponse.next();
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  return response;
}

export const config = {
  matcher: [
    "/radio/:path*",
    "/explore/:path*",
    "/profile/:path*",
    "/stats/:path*",
    "/social/:path*",
  ],
};
