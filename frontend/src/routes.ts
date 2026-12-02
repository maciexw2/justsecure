import type { Session } from "next-auth";

export const authRoutes = ["/login", "/register"];
export const protectedRoutes = ["/upload", "/receive", "/profile"];

export function hasActiveSession(session: Session | null) {
  return Boolean(session?.accessToken && session.accessTokenExpires &&
    session.accessTokenExpires * 1000 > Date.now());
}
