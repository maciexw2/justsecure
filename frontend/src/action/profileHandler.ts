"use server";

import { revalidatePath } from "next/cache";
import { getAccessToken } from "@/hooks/useCurrentUserServer";
import { nameSchema, passwordSchema } from "@/types/authType";
import { withActionHandler } from "@/utils/actionUtils";
import { ApiError } from "@/utils/errorUtils";
import { globalApiCall, jsonBody } from "@/utils/globalApiCall";

export async function changeName(input: unknown) {
  return withActionHandler(async () => {
    const parsed = nameSchema.safeParse(input);
    if (!parsed.success) throw new ApiError(400, "Enter a display name of up to 80 characters.");
    await globalApiCall("/users/name", { accessToken: await getAccessToken(), method: "PUT", ...jsonBody(parsed.data) });
    revalidatePath("/profile");
  });
}

export async function changePassword(input: unknown) {
  return withActionHandler(async () => {
    const parsed = passwordSchema.safeParse(input);
    if (!parsed.success) throw new ApiError(400, "Check your passwords and confirmation.");
    const { old_password, new_password } = parsed.data;
    await globalApiCall("/users/password", {
      accessToken: await getAccessToken(), method: "PUT", ...jsonBody({ old_password, new_password }),
    });
  });
}
