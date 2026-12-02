import { getAccessToken } from "@/hooks/useCurrentUserServer";
import { ApiError, RedirectError } from "./errorUtils";

export async function withFileRoute(
  request: Request,
  handler: (accessToken: string) => Promise<Response>,
) {
  const expectedOrigin = new URL(process.env.AUTH_URL ?? request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin) {
    return Response.json({ message: "Origin is not allowed." }, { status: 403 });
  }

  try {
    return await handler(await getAccessToken());
  } catch (error) {
    if (error instanceof RedirectError) return Response.json({ message: error.message }, { status: 401 });
    if (error instanceof ApiError) return Response.json({ message: error.message }, { status: error.status });
    console.error(error);
    return Response.json({ message: "The file request could not be completed." }, { status: 500 });
  }
}
