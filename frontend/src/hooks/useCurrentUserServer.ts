import { cache } from "react";
import { auth } from "@/auth";
import { hasActiveSession } from "@/routes";
import type { PublicUser } from "@/types/api";
import { RedirectError } from "@/utils/errorUtils";
import { globalApiCall } from "@/utils/globalApiCall";

export const getAccessToken = cache(async () => {
  const session = await auth();
  if (!session?.accessToken || !hasActiveSession(session)) throw new RedirectError();
  return session.accessToken;
});

export const useCurrentUserServer = cache(async (): Promise<PublicUser> => {
  const response = await globalApiCall("/users/me", { accessToken: await getAccessToken() });
  return response.json();
});
