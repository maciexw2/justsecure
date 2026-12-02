import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { loginSchema } from "@/types/authType";
import type { LoginResponse } from "@/types/api";
import { globalApiCall, jsonBody } from "@/utils/globalApiCall";
import { ApiError } from "@/utils/errorUtils";

class LoginUnavailable extends CredentialsSignin {
  code = "service_unavailable";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 86400 },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;
        try {
          const response = await globalApiCall("/auth/login", { method: "POST", ...jsonBody(parsed.data) });
          const { token, expires_at, user }: LoginResponse = await response.json();
          return { id: user.id, name: user.name, email: user.email, accessToken: token, accessTokenExpires: expires_at };
        } catch (error) {
          if (error instanceof ApiError && error.status < 500) return null;
          throw new LoginUnavailable();
        }
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.accessToken = user.accessToken;
        token.accessTokenExpires = user.accessTokenExpires;
      }
      return token;
    },
    session({ session, token }) {
      session.accessToken = token.accessToken;
      session.accessTokenExpires = token.accessTokenExpires;
      return session;
    },
  },
});
