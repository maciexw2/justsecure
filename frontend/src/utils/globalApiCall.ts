import { ApiError, RedirectError } from "./errorUtils";

export async function globalApiCall(
  path: string,
  options: RequestInit & { accessToken?: string; duplex?: "half" } = {},
): Promise<Response> {
  const { accessToken, ...init } = options;
  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const base = process.env.BACKEND_URL ?? "http://127.0.0.1:8000";

  let response: Response;
  try {
    response = await fetch(`${base.replace(/\/$/, "")}/api${path}`, {
      ...init,
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    throw new ApiError(503, "The file server is unavailable. Try again shortly.");
  }

  if (!response.ok) {
    if (response.status === 401 && accessToken) throw new RedirectError();
    const detail = await response.json().catch(() => null);
    throw new ApiError(response.status, detail?.message ?? "The request could not be completed.");
  }
  return response;
}

export function jsonBody(value: unknown): RequestInit {
  return { headers: { "Content-Type": "application/json" }, body: JSON.stringify(value) };
}
