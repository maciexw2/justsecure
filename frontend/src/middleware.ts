import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { authRoutes, hasActiveSession, protectedRoutes } from "@/routes";

export default auth((request) => {
  const { pathname, searchParams } = request.nextUrl;
  const signedIn = hasActiveSession(request.auth);
  if (!signedIn && protectedRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (signedIn && authRoutes.includes(pathname) && !searchParams.has("expired")) {
    return NextResponse.redirect(new URL("/upload", request.url));
  }
  return NextResponse.next();
});

export const config = {
  runtime: "nodejs",
  matcher: ["/login", "/register", "/upload/:path*", "/receive/:path*", "/profile/:path*"],
};
