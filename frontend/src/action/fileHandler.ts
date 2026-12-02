"use server";

import { getAccessToken } from "@/hooks/useCurrentUserServer";
import type { FilePage } from "@/types/api";
import { withActionHandler } from "@/utils/actionUtils";
import { globalApiCall } from "@/utils/globalApiCall";

export async function searchRecipients(query: string) {
  return withActionHandler(async (): Promise<string[]> => {
    const params = new URLSearchParams({ query });
    const response = await globalApiCall(`/users/search-emails?${params}`, { accessToken: await getAccessToken() });
    return response.json();
  });
}

export async function listFiles(kind: "send" | "receive", page: number, limit: number) {
  return withActionHandler(async (): Promise<FilePage> => {
    const path = kind === "send" ? "/list/send" : "/list/receive";
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    const response = await globalApiCall(`${path}?${params}`, { accessToken: await getAccessToken() });
    return response.json();
  });
}
