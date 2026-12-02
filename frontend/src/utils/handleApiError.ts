import { redirect } from "next/navigation";
import { ApiError, RedirectError } from "./errorUtils";

export function handleApiError(error: unknown): string {
  if (error instanceof RedirectError) redirect("/login?expired=1");
  if (error instanceof ApiError) return error.message;
  console.error(error);
  return "The request could not be completed.";
}
