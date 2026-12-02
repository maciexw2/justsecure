import { retrieveSchema } from "@/types/authType";
import { ApiError } from "@/utils/errorUtils";
import { withFileRoute } from "@/utils/fileRoute";
import { globalApiCall, jsonBody } from "@/utils/globalApiCall";

async function readDownloadRequest(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "Enter the file password.");

  const decoder = new TextDecoder();
  let length = 0;
  let input = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 4096) {
      await reader.cancel();
      throw new ApiError(413, "The download request is too large.");
    }
    input += decoder.decode(value, { stream: true });
  }
  let value: unknown;
  try {
    value = JSON.parse(input + decoder.decode());
  } catch {
    throw new ApiError(400, "Enter the file password.");
  }
  const parsed = retrieveSchema.safeParse(value);
  if (!parsed.success) throw new ApiError(400, "Enter the file password.");
  return parsed.data;
}

export function POST(request: Request) {
  return withFileRoute(request, async (accessToken) => {
    const input = await readDownloadRequest(request);
    const response = await globalApiCall("/file/retrieve", {
      method: "POST", accessToken, ...jsonBody(input),
    });
    const headers = new Headers();
    for (const name of ["content-type", "content-disposition", "x-content-type-options", "cache-control"]) {
      const value = response.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(response.body, { headers });
  });
}
