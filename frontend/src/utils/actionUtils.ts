import { handleApiError } from "./handleApiError";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

export async function withActionHandler<T>(action: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await action() };
  } catch (error) {
    return { ok: false, error: handleApiError(error) };
  }
}
