import { revalidatePath } from "next/cache";
import { ApiError } from "@/utils/errorUtils";
import { withFileRoute } from "@/utils/fileRoute";
import { globalApiCall } from "@/utils/globalApiCall";

export function POST(request: Request) {
  return withFileRoute(request, async (accessToken) => {
    const contentType = request.headers.get("content-type");
    if (!request.body || !contentType?.toLowerCase().startsWith("multipart/form-data;")) {
      throw new ApiError(400, "Send the file as multipart form data.");
    }

    const response = await globalApiCall("/file/upload", {
      accessToken,
      method: "POST",
      headers: { "Content-Type": contentType },
      body: request.body,
      duplex: "half",
    });
    revalidatePath("/upload");
    return Response.json(await response.json(), { status: response.status });
  });
}
