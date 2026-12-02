"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { signIn, signOut } from "@/auth";
import { loginSchema, registerSchema } from "@/types/authType";
import { globalApiCall, jsonBody } from "@/utils/globalApiCall";
import { withActionHandler } from "@/utils/actionUtils";
import { ApiError } from "@/utils/errorUtils";

export async function loginAccount(input: unknown) {
  return withActionHandler(async () => {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) throw new ApiError(400, "Check your email and password.");
    try {
      await signIn("credentials", { ...parsed.data, redirect: false });
    } catch (error) {
      if (error instanceof CredentialsSignin && error.code === "service_unavailable") {
        throw new ApiError(503, "The file server is unavailable. Try again shortly.");
      }
      if (error instanceof AuthError) throw new ApiError(401, "The email or password was incorrect.");
      throw error;
    }
  });
}

export async function registerAccount(input: unknown) {
  return withActionHandler(async () => {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) throw new ApiError(400, "Check your name, email, and password.");
    await globalApiCall("/auth/register", { method: "POST", ...jsonBody(parsed.data) });
  });
}

export async function logoutAccount() {
  await signOut({ redirectTo: "/login" });
}
